import { defineTool } from '@deepseek-ai/dsh-tools'
const mk = (paramsProp) => ({ name:'x', description:'d', parameters:{ operation:{type:'string', enum:['run','help'], required:true, description:'op'}, parameters: paramsProp }, output:{schema:{type:'string'}}, execute:async()=>'ok' })
for (const [label, prop] of [['json', {type:'json', description:'args'}], ['object+addl', {type:'object', additionalProperties:true, description:'args'}]]) {
  try { defineTool(mk(prop)); console.log('OK  ', label) } catch (e) { console.log('FAIL', label, '-', e.violations?.join('; ') ?? e.message) }
}
