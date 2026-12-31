# Forja (fa) para VS Code

Extensión oficial de **Forja (fa)**:

- Resaltado de sintaxis (TextMate), configuración del lenguaje y tema de colores **Forja** con la paleta de la app.
- Cliente LSP opcional (`forja-lsp`): diagnósticos y autocompletado.
- Debugger DAP opcional (`forja-dap`): breakpoints, paso a paso e inspección.
- Cuatro atajos: ejecutar, compilar, aot y transmitir.

## Atajos

| Tecla | Comando | Ejecuta |
|---|---|---|
| `Ctrl+Alt+R` | `forja.run` | `forja ejecutar <archivo.fa>` |
| `Ctrl+Alt+B` | `forja.build` | `forja compilar <archivo.fa>` |
| `Ctrl+Alt+A` | `forja.aot` | `forja aot <archivo.fa>` |
| `Ctrl+Alt+H` | `forja.transmitir` | `forja transmitir <archivo.fa>` |
| `Ctrl+Alt+D` | `forja.runDebug` | inicia la depuración DAP |

Los comandos también están disponibles en la paleta de comandos de VS Code.

## LSP y debugger

- **LSP**: se inicia `forja-lsp` automáticamente si está en `PATH` o en `target/debug|release`. Se puede configurar `forja.lsp.path` o desactivar con `forja.lsp.enabled: false`.
- **Debugger**: usa `forja-dap` (compilar con `cargo build --features dap`) mediante la configuración `Forja: Debug archivo activo` (`type: "forja"`).

## Tema y paleta

El tema **Forja** reproduce la paleta de código de la app:

| Token | Color | Uso |
|---|---|---|
| `keyword` | `#ff8c69` | `variable`, `si`, `funcion`, `clase`, `coincidir`, etc. |
| `type` | `#82b1ff` | `Entero`, `Decimal`, `Texto`, `Booleano`, `Exacto` |
| `function` | `#ffd666` | funciones y llamadas |
| `string` | `#a3e68f` | textos entre comillas |
| `number` | `#ffb74d` | literales numéricos |
| `comment` | `#8e807a` | comentarios `//`, `#`, `/* */` |
| `operator` / `punctuation` | `#b0a09a` | operadores y símbolos |
| `variable` | `#f5ede8` | identificadores base |

Fondo de código: `#080607`, borde: `#2d2325`. La misma paleta se usa en `/docs` y en `forja colorear`.

## Configuración

| Nombre | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `forja.command` | `string` | `"forja"` | Comando o ruta absoluta a la CLI Forja |
| `forja.lsp.path` | `string` | `""` | Ruta al binario `forja-lsp` |
| `forja.lsp.enabled` | `boolean` | `true` | Habilitar/deshabilitar el LSP |

## Desarrollo

```bash
cd vscode/forja-syntax
npm install
npm run compile
npx @vscode/vsce package
```
