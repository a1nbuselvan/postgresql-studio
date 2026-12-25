import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
// Register only SQL/PostgreSQL grammars instead of all 70+ Monaco languages
import 'monaco-editor/esm/vs/basic-languages/sql/sql.contribution';
import 'monaco-editor/esm/vs/basic-languages/pgsql/pgsql.contribution';
// Keep essential editor UX features (autocomplete, find, formatting, clipboard, comments)
import 'monaco-editor/esm/vs/editor/contrib/suggest/browser/suggestController';
import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController';
import 'monaco-editor/esm/vs/editor/contrib/comment/browser/comment';
import 'monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching';
import 'monaco-editor/esm/vs/editor/contrib/multicursor/browser/multicursor';
import 'monaco-editor/esm/vs/editor/contrib/wordHighlighter/browser/wordHighlighter';

// Configure Monaco web worker locally for offline & Electron file:// compatibility
self.MonacoEnvironment = {
  getWorker() {
    return new editorWorker();
  },
};
