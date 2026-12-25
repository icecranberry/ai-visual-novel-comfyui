// Only rewrite literals which contribute to a rendered value, never the tests,
// keys or arguments that select it. Template offsets from Vue include one "(".
import { babelParse, walk } from 'vue/compiler-sfc'

const han = /\p{Script=Han}/u
const captions = new Set(['title','alt','label','placeholder','hint','description','text','subtitle',
  'aria-label','aria-description','apply-text','confirm-text','cancel-text','ok-text','on-text','off-text',
  'empty-text','loading-text','close-label','submit-text','search-placeholder','empty-label','tip','tooltip'])
const optionKeys = new Set(['label','title','closeLabel','description','hint','eyebrow','subtitle'])
const property = node => node?.computed ? '' : node?.key?.name ?? node?.key?.value

export function literal(node) {
  if (node.type === 'StringLiteral') return { text:node.value }
  if (node.type !== 'TemplateLiteral' || node.quasis.some(q => q.value.cooked == null)) return
  const parts = node.quasis.map(q => q.value.cooked)
  if (parts.some(p => /\{\d+\}/.test(p))) return
  const text = parts.map((p,i) => i ? '{'+(i-1)+'}'+p : p).join('')
  return { text, expressions:node.expressions }
}

function displayLeaves(node, take, isList = false) {
  if (!node) return
  switch (node.type) {
    case 'StringLiteral':
    case 'TemplateLiteral':
      if (!isList) take(node)
      break
    case 'ConditionalExpression':
      displayLeaves(node.consequent,take,isList)
      displayLeaves(node.alternate,take,isList)
      break
    case 'LogicalExpression':
      if (node.operator !== '&&') displayLeaves(node.left,take,isList)
      displayLeaves(node.right,take,isList)
      break
    case 'BinaryExpression':
      if (node.operator === '+' && !isList) {
        displayLeaves(node.left,take)
        displayLeaves(node.right,take)
      }
      break
    case 'ArrayExpression':
      for (const item of node.elements) displayLeaves(item,take,isList)
      break
    case 'ObjectExpression':
      for (const item of node.properties) {
        if (item.type === 'ObjectProperty' && optionKeys.has(property(item))) displayLeaves(item.value,take)
      }
      break
    case 'MemberExpression':
      if (node.object.type === 'ObjectExpression' && !isList) {
        for (const item of node.object.properties) if (item.type === 'ObjectProperty') displayLeaves(item.value,take)
      }
  }
}

export function templateExpressions(node,code) {
  const sites=[]
  function inspect(exp,kind) {
    if (!exp?.ast || exp.loc.source !== exp.content || !han.test(exp.content)) return
    const base=exp.loc.start.offset-1
    displayLeaves(exp.ast, child => {
      const value=literal(child)
      if (!value || !han.test(value.text)) return
      const params = value.expressions?.map(e=>code.slice(base+e.start,base+e.end))
      const line=exp.loc.start.line+child.loc.start.line-1
      sites.push({kind, line, endLine:line+child.loc.end.line-child.loc.start.line,
        text:value.text, params, start:base+child.start,end:base+child.end})
    },kind===':options')
  }
  if (node.type===5) inspect(node.content,'expression')
  for (const p of node.props || []) {
    if (p.type!==7 || p.name!=='bind' || !p.arg?.isStatic) continue
    const name = p.arg.content
    if (captions.has(name) || name==='options') inspect(p.exp,':'+name)
  }
  return sites
}

export const isCaption = key => captions.has(key)

// Slots made solely of text and simple interpolations are translated as a sentence.
// Keep markup, calls and impure expressions in their original Vue nodes.
export function sentence(node,code) {
  const children = node.children
  if (!children?.some(c=>c.type === 5) || !children.some(c=>c.type===2 && han.test(c.content))) return
  if (children.some(c=>c.type!==2 && (c.type!==5 || !/^[\w$]+(?:\??\.[\w$]+)*$/.test(c.content.content)))) return
  const params=[]
  const text=children.map(c=>c.type===2 ? c.content : '{'+(params.push(c.content.content)-1)+'}').join('').trim()
  if (!han.test(text)) return
  const start=children[0].loc.start,end=children.at(-1).loc.end
  return {kind:'sentence', line:start.line, endLine:end.line, text, params, start:start.offset,end:end.offset}
}

export const encodeText = text => "'" + text.replace(/['"&<>\\{}\r\n\u2028\u2029]/gu,
  ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'))+"'"
export function displayCall(site,fn='$ui') {
  const args=site.params?.length ? ', ['+site.params.map(p=>'('+p+')').join(', ')+']' : ''
  return fn + '(' + encodeText(site.text) + args + ')'
}

const nameOf = n => n?.name || n?.property?.name || ''
const sink = /^(?:notify|flash|showToast|showError|showSuccess|toast|alert|confirm|prompt|askConfirm|showConfirm|errorToast|setStatusMessage|confirmAction|showNotice|showTip|warnToast|showMessage|pushToast|showAlert|openConfirm|showDialog|setHint|showFeedback|showStatus|notifyError|toastError|messageBox)$/i
const heading = /^(?:label|title|subtitle|hint|description|tooltip|tip|emptyText|titleText|help|placeholder|ariaLabel|confirmText|cancelText|loadingText|closeLabel|unit|caption|summary|badge|actionText)$/i
const displayName = /(?:Label|Title|Hint|Subtitle|Tooltip|Tip|Message|Text|Desc|Placeholder|Warning|StatusText|PromptMessage|Confirm|Error|Description|Caption|Notice|Summary|Toast|Button|Heading|Time|Duration|Count|Reason|Banner|Feedback|Dialog|Description|Headline|Help|Progress|Status|ToastMsg|Subline|Empty|Instruction|Display|Action|ListName|UserHint|Badge|Intro|Info)s?$/i
const cleanName = n => n?.property?.name==='value' ? nameOf(n.object) : nameOf(n)
function classify(anc,node) {
  const parent=anc.at(-1)
  if (parent?.type==='ObjectProperty' && parent.key===node) return
  if (parent?.type==='TaggedTemplateExpression') return
  let owner=''
  for(let i=anc.length-1;i>=0;i--) {
    const p=anc[i]
    owner=p.type==='VariableDeclarator' ? nameOf(p.id)
      : p.type==='FunctionDeclaration' ? nameOf(p.id)
      : p.type==='AssignmentExpression' ? cleanName(p.left) : ''
    if (owner) break
  }
  let kind='other', current=node, prop='', caller=''
  for (let i=anc.length-1;i>=0;i--) {
    const p=anc[i]
    if (p.type==='ConditionalExpression' && p.test===current) return
    if (p.type==='LogicalExpression' && p.operator==='&&' && p.left===current) return
    if (p.type==='BinaryExpression' && p.operator!=='+') return
    if (/^(MemberExpression|OptionalMemberExpression|SwitchCase|RegExpLiteral|JSXAttribute)$/.test(p.type)) return
    if (p.type==='TemplateLiteral') return
    if (/^(CallExpression|OptionalCallExpression|NewExpression)$/.test(p.type)) {
      caller = nameOf(p.callee)
      if (['$msg','msg','tr','uiText','__lsText','includes','startsWith','endsWith','indexOf','replace','replaceAll','match','test','split','querySelector','closest','dispatchEvent','getItem','setItem','warn','log','debug','info'].includes(caller)) return
      if (sink.test(caller) && p.arguments[0]===current) kind='notice'
      else if (caller==='emit' && /(?:toast|notify|notice|error|feedback|warn|alert)/i.test(p.arguments[0]?.value) && p.arguments[1]===current) kind='notice'
      else if (caller==='Error' && p.type==='NewExpression') kind='error'
      else if (caller==='ref' && displayName.test(owner)) kind='display'
      break
    }
    if (p.type==='ObjectProperty') {
      prop=property(p)
      if (prop==='default' || prop==='type' || prop==='value') return
      if (heading.test(prop)) kind='label'
      else if (/^(?:message|error|reason|detail|statusText|text|desc|sub|note|successText|empty|actionLabel|progressText)$/i.test(prop)) kind='detail'
      break
    }
    if (p.type==='AssignmentExpression'|| p.type==='VariableDeclarator' || p.type==='ReturnStatement' || p.type==='ArrowFunctionExpression') {
      if (displayName.test(owner)) kind='display'
      break
    }
    if (p.type==='AssignmentPattern' || p.type==='ImportDeclaration') return
    current=p
  }
  return {kind,owner,prop,caller}
}

// Only explicitly enrolled script literals are changed. The tuple is more stable
// than line numbers and keeps API fields, prompt templates and user data opaque.
export function scriptSites(source,offset=0,line=1,lang='js') {
  if (!han.test(source)) return []
  const ast=babelParse(source,{sourceType:'module',plugins:lang==='ts'?['typescript']:[]})
  const sites=[],anc=[]
  walk(ast,{
    enter(node) {
      if (node.type==='StringLiteral'||node.type==='TemplateLiteral') {
        const value=literal(node)
        if (value && han.test(value.text)) {
          const hit=classify(anc,node)
          if (hit) {
            const parent=anc.at(-1)
            // Keep confirmation text reactive when it only reads already captured data.
            const readOnly = node.type==='StringLiteral' || (hit.prop==='message' &&
              value.expressions?.every(e=>/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(source.slice(e.start,e.end))))
            const getter=parent.type==='ObjectProperty' && property(parent) && !parent.computed && readOnly
              && /^[A-Za-z_$][\w$]*$/.test(property(parent)) ? property(parent) : ''
            const params=value.expressions?.map(e=>source.slice(e.start,e.end))
            const id=[hit.kind,hit.owner,hit.prop,hit.caller,value.text].join('|')
            sites.push({...hit,id,text:value.text,params,getter,line:line+node.loc.start.line-1,
              start:node.start+offset,end:node.end+offset,propStart:getter?parent.start+offset:undefined})
          }
        }
      }
      anc.push(node)
    },
    leave(){anc.pop()},
  })
  return sites
}

// Imports are relative to the compiled source file. Node utilities reading the
// original sources, including export tooling and tests, do not require Vite.
const townLabelMaps = new Set(['invitationPeriods','titles','when','succession','values','sharing','kinds','times','strains','VENUE_STATUS_TEXT'])
export function rewriteScript(rendered, block, approved, path, file) {
  if (!block || !approved?.size) return
  const offset=block.loc.start.offset
  const town = file?.startsWith('components/town/') || file === 'views/TownView.vue'
  let imported=false
  for (const site of scriptSites(block.content,offset,block.loc.start.line,block.lang)) {
    if (!approved.has(site.id)) continue
    const call=displayCall(site,'__lsText')
    if (site.getter && (site.kind==='label' || site.kind==='detail' || (town && townLabelMaps.has(site.owner)) || ['comparison','labels','statusLabels','TOUCH_LABELS','STANDING_ACTION_LABELS','ITEM_KIND_LABELS','EFFECT_KIND_LABELS','OPTION_LABELS','SHOP_ERROR_TEXTS','TIER_PRICES','ASSET_STEP_LABELS','STATUS_LABELS','SOURCE_LABELS'].includes(site.owner) || ['okText','cancelText'].includes(site.getter))) {
      // Read display-only fields on demand so static option lists also switch language.
      rendered.overwrite(site.propStart,site.end,'get '+site.getter+'() { return '+call+' }')
    } else rendered.overwrite(site.start,site.end,call)
    imported=true
  }
  if (imported) rendered.appendLeft(offset,'\nimport { uiText as __lsText } from '+JSON.stringify(path)+'\n')
}
