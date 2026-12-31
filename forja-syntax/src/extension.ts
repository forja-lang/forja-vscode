import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

let terminal: vscode.Terminal | undefined;
let canalSalida: vscode.OutputChannel;
let clienteLsp: any;

function comandoForja(): string {
    return vscode.workspace.getConfiguration('forja').get<string>('command', 'forja') || 'forja';
}

function carpetaRaiz(): string {
    if (vscode.workspace.workspaceFolders?.[0]) {
        return vscode.workspace.workspaceFolders[0].uri.fsPath;
    }
    const editor = vscode.window.activeTextEditor;
    return editor ? path.dirname(editor.document.fileName) : process.cwd();
}

function obtenerTerminal(contexto: vscode.ExtensionContext): vscode.Terminal {
    if (!terminal) {
        terminal = vscode.window.createTerminal({ name: 'Forja', cwd: carpetaRaiz() });
        contexto.subscriptions.push(
            vscode.window.onDidCloseTerminal((cerrada) => {
                if (cerrada === terminal) terminal = undefined;
            })
        );
    }
    return terminal;
}

function ejecutar(contexto: vscode.ExtensionContext, argumentos: string[]) {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.document.languageId !== 'forja') {
        vscode.window.showErrorMessage('Abrí un archivo Forja (.fa) para usar este comando.');
        return;
    }
    const binario = comandoForja();
    const cmd = [
        binario.includes(' ') ? `"${binario}"` : binario,
        ...argumentos,
        `"${editor.document.fileName}"`,
    ].join(' ');
    const t = obtenerTerminal(contexto);
    t.show();
    t.sendText(cmd);
}

// ── LSP ─────────────────────────────────────────────────────────────────

function buscarEnRuta(nombreBinario: string): string | undefined {
    const esWindows = process.platform === 'win32';
    const nombreEjecutable = esWindows ? `${nombreBinario}.exe` : nombreBinario;
    for (const directorio of (process.env.PATH || '').split(path.delimiter)) {
        try {
            const rutaCompleta = path.join(directorio, nombreEjecutable);
            if (fs.existsSync(rutaCompleta)) return rutaCompleta;
        } catch {
            continue;
        }
    }
    return undefined;
}

function buscarBinario(nombre: string): string | undefined {
    const configurada = vscode.workspace.getConfiguration('forja').get<string>('lsp.path', '');
    if (nombre === 'forja-lsp' && configurada && fs.existsSync(configurada)) return configurada;

    const enRuta = buscarEnRuta(nombre);
    if (enRuta) return enRuta;

    const nombreEjecutable = process.platform === 'win32' ? `${nombre}.exe` : nombre;
    let directorio = __dirname;
    for (let i = 0; i < 6; i++) {
        for (const perfil of ['debug', 'release']) {
            const candidato = path.join(directorio, 'target', perfil, nombreEjecutable);
            if (fs.existsSync(candidato)) return candidato;
        }
        const padre = path.dirname(directorio);
        if (padre === directorio) break;
        directorio = padre;
    }
    return undefined;
}

function iniciarClienteLsp() {
    if (!vscode.workspace.getConfiguration('forja').get<boolean>('lsp.enabled', true)) {
        canalSalida.appendLine('LSP deshabilitado por configuración');
        return;
    }

    let ClienteLenguaje: any;
    let TipoTransporte: any;
    try {
        const lsp = require('vscode-languageclient/node');
        ClienteLenguaje = lsp.LanguageClient;
        TipoTransporte = lsp.TransportKind;
    } catch {
        canalSalida.appendLine('vscode-languageclient no disponible — LSP deshabilitado');
        return;
    }

    const rutaServidor = vscode.workspace.getConfiguration('forja').get<string>('lsp.path', '')
        || buscarBinario('forja-lsp')
        || '';
    if (!rutaServidor) {
        canalSalida.appendLine('forja-lsp no encontrado (compilá con `cargo build --features lsp`). LSP deshabilitado.');
        return;
    }

    const opcionesServidor = {
        run: { command: rutaServidor, transport: TipoTransporte.stdio },
        debug: { command: rutaServidor, transport: TipoTransporte.stdio },
    };
    const opcionesCliente = {
        documentSelector: [{ scheme: 'file', language: 'forja' }],
        synchronize: {
            fileEvents: vscode.workspace.createFileSystemWatcher('**/*.fa'),
        },
        outputChannel: canalSalida,
        traceOutputChannel: canalSalida,
    };

    clienteLsp = new ClienteLenguaje('forja-lsp', 'Forja Language Server', opcionesServidor, opcionesCliente);
    clienteLsp.start();
    canalSalida.appendLine(`Cliente LSP iniciado: ${rutaServidor}`);
}

// ── Debugger (DAP) ──────────────────────────────────────────────────────

class FabricaDescriptoresDepuracionForja implements vscode.DebugAdapterDescriptorFactory {
    createDebugAdapterDescriptor(_sesion: vscode.DebugSession): vscode.DebugAdapterDescriptor | undefined {
        const rutaDap = buscarBinario('forja-dap');
        if (!rutaDap) {
            const mensaje = 'forja-dap no encontrado. Compila con: cargo build --features dap';
            canalSalida.appendLine('[ADVERTENCIA] ' + mensaje);
            vscode.window.showErrorMessage(mensaje, 'Entendido');
            return undefined;
        }
        canalSalida.appendLine(`Binario DAP: ${rutaDap}`);
        return new vscode.DebugAdapterExecutable(rutaDap, []);
    }
}

class ProveedorConfiguracionDepuracionForja implements vscode.DebugConfigurationProvider {
    provideDebugConfigurations(
        _carpeta: vscode.WorkspaceFolder | undefined,
        _token?: vscode.CancellationToken
    ): vscode.DebugConfiguration[] {
        return [{
            type: 'forja',
            request: 'launch',
            name: 'Forja: Debug archivo activo',
            program: '${file}',
        }];
    }

    resolveDebugConfiguration(
        _carpeta: vscode.WorkspaceFolder | undefined,
        configuracionDepuracion: vscode.DebugConfiguration,
        _token?: vscode.CancellationToken
    ): vscode.DebugConfiguration | undefined {
        if (!configuracionDepuracion.program) {
            const editor = vscode.window.activeTextEditor;
            if (editor && editor.document.languageId === 'forja') {
                configuracionDepuracion.program = editor.document.fileName;
            }
        }
        return configuracionDepuracion;
    }
}

export function activate(contexto: vscode.ExtensionContext) {
    canalSalida = vscode.window.createOutputChannel('Forja');
    contexto.subscriptions.push(canalSalida);

    iniciarClienteLsp();

    contexto.subscriptions.push(
        vscode.debug.registerDebugAdapterDescriptorFactory('forja', new FabricaDescriptoresDepuracionForja()),
        vscode.debug.registerDebugConfigurationProvider('forja', new ProveedorConfiguracionDepuracionForja())
    );

    contexto.subscriptions.push(
        vscode.commands.registerCommand('forja.run', () => ejecutar(contexto, ['ejecutar'])),
        vscode.commands.registerCommand('forja.build', () => ejecutar(contexto, ['compilar'])),
        vscode.commands.registerCommand('forja.aot', () => ejecutar(contexto, ['aot'])),
        vscode.commands.registerCommand('forja.transmitir', () => ejecutar(contexto, ['transmitir'])),
        vscode.commands.registerCommand('forja.runDebug', () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor || editor.document.languageId !== 'forja') {
                vscode.window.showErrorMessage('No hay un archivo Forja activo');
                return;
            }
            vscode.debug.startDebugging(vscode.workspace.workspaceFolders?.[0], {
                type: 'forja',
                name: 'Forja: Debug archivo activo',
                request: 'launch',
                program: editor.document.fileName,
            });
        })
    );
}

export function deactivate() {
    terminal = undefined;
    if (clienteLsp) {
        try { clienteLsp.stop(); } catch { /* ignore */ }
        clienteLsp = undefined;
    }
}
