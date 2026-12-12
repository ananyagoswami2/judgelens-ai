import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it,expect } from 'vitest';
import { ProblemForm,EMPTY_PROBLEM } from '@/components/workspace/ProblemForm';
import { DEMO_PROBLEMS } from '@/lib/demo-data';

function render(problem=EMPTY_PROBLEM) {
  const noop=()=>{};
  return renderToStaticMarkup(createElement(ProblemForm,{
    problem, onChange:noop, onRunAudit:noop, onLoadDemo:noop, onClear:noop,
    isAuditing:false, demoMode:false, setDemoMode:noop
  }));
}
function disabled(html:string,label:string){
  const button=html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g)?.find(b=>b.includes(label));
  expect(button).toBeDefined();
  return button!.includes('disabled=');
}
it('provides the statement, editor, cases and all actions together',()=>{
  const html=render(DEMO_PROBLEMS[0].problem);
  for(const text of ['Problem Statement','Your code','Custom input','Expected output','Actual output','Analysis','Limits']) expect(html).toContain(text);
  for(const action of ['Run Code','Submit Code','Run Audit']) expect(disabled(html,action)).toBe(false);
});
it('can run a standalone snippet without publishing an incomplete audit',()=>{
  const html=render({...EMPTY_PROBLEM,referenceSolution:'print(42)',programmingLanguage:'python'});
  expect(disabled(html,'Run Code')).toBe(false);
  expect(disabled(html,'Submit Code')).toBe(true);
  expect(disabled(html,'Run Audit')).toBe(true);
});
it('allows auditing without a runnable solution or samples',()=>{
  const html=render({...EMPTY_PROBLEM,title:'Sum',statement:'Add two numbers',samples:[]});
  expect(disabled(html,'Run Code')).toBe(true);
  expect(disabled(html,'Run Audit')).toBe(false);
});
