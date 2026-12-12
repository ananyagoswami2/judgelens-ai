import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import type { Language } from '@/lib/playground';

const syntax = {python:[python()],cpp:[cpp()],java:[java()],javascript:[javascript()]};

export default function Editor({language,source,locked,onChange}:{
  language:Language;source:string;locked:boolean;onChange:(value:string)=>void;
}) {
  return <CodeMirror aria-label="Source code" theme="light" value={source}
    extensions={syntax[language]} height="var(--editor-height)"
    readOnly={locked} onChange={onChange} placeholder="Type or paste your solution here…"
    basicSetup={{tabSize:4,foldGutter:true,highlightActiveLine:true}}/>;
}
