/**
 * dsh-tiny-tool client settings UI.
 *
 * Registers the plugin's own settings page in the DSH Plugins manager. The
 * page lists every tool with an exempt / hide checkbox, plus prefix and
 * basic-tool options, and saves through the settings service under the
 * entry id namespace.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
window.__ModuleLoader__?.load({
    id: 'dsh-tiny-tool',
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    factory: (require) => {
        const React = require('react');
        // Settings namespace = the plugin's entry id, which is what the settings
        // service keys forms and revisions by.
        const NS = 'dsh-tiny-tool';
        const REGEX_DOCS = 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp';
        const CSS = `
.dtt-root{display:grid;gap:16px;color:var(--dsw-alias-label-primary,inherit);font-size:13px;line-height:20px}
.dtt-section{display:grid;gap:8px}
.dtt-sectionTitle{margin:0;font-size:14px;font-weight:600;line-height:22px}
.dtt-help{margin:0;color:var(--dsw-alias-label-caption,inherit);font-size:12px;line-height:18px}
.dtt-divider{border:0;border-top:.5px solid var(--dsw-alias-border-l4,rgba(127,127,127,.25));margin:2px 0}
.dtt-list{border:.5px solid var(--dsw-alias-border-l4,rgba(127,127,127,.25));border-radius:16px;overflow:hidden}
.dtt-row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-top:.5px solid var(--dsw-alias-border-l4,rgba(127,127,127,.25))}
.dtt-row:first-child{border-top:0}
.dtt-rowStack{display:grid;gap:8px;min-width:0;flex:1 1 auto}
.dtt-rowText{display:grid;gap:2px;min-width:0;flex:1 1 auto}
.dtt-rowName{font-size:14px;font-weight:600;line-height:22px;overflow-wrap:anywhere}
.dtt-rowMeta{color:var(--dsw-alias-label-caption,inherit);font-size:12px;line-height:18px;overflow-wrap:anywhere}
.dtt-link{text-decoration:underline}
.dtt-switch{position:relative;flex:0 0 auto;width:36px;height:20px;padding:2px;border:0;border-radius:10px;background:var(--dsw-alias-border-l3,rgba(127,127,127,.4));cursor:pointer}
.dtt-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary,#4d6bfe)}
.dtt-switch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:2px}
.dtt-switchThumb{display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-primary-foreground,#fff);transition:transform .12s ease}
.dtt-switch[aria-checked=true] .dtt-switchThumb{transform:translateX(16px)}
.dtt-error{margin:0;color:var(--dsw-alias-state-error-primary,#d63e3e);font-size:12px}
.dtt-scroll{max-height:280px;overflow:auto;border:.5px solid var(--dsw-alias-border-l4,rgba(127,127,127,.25));border-radius:12px}
.dtt-table{width:100%;border-collapse:collapse;font-size:13px}
.dtt-table th{position:sticky;top:0;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.06));text-align:left;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,inherit);padding:6px 12px}
.dtt-table td{padding:6px 12px;border-top:.5px solid var(--dsw-alias-border-l4,rgba(127,127,127,.25));vertical-align:middle}
.dtt-colCheck{width:76px;text-align:center}
.dtt-name{font-weight:500;overflow-wrap:anywhere}
.dtt-meta{color:var(--dsw-alias-label-caption,inherit);font-size:12px;overflow-wrap:anywhere}
.dtt-table input[type=checkbox]{accent-color:var(--dsw-alias-brand-primary,#4d6bfe);cursor:pointer;width:14px;height:14px}
.dtt-toolbar{display:flex;gap:8px;align-items:center}
.dtt-input{flex:1;min-width:0;height:28px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l4,rgba(127,127,127,.3));border-radius:8px;background:var(--dsw-alias-bg-layer-1,transparent);color:inherit;font:inherit;font-size:12px}
.dtt-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
.dtt-button{height:28px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l4,rgba(127,127,127,.3));border-radius:8px;background:0 0;color:inherit;font:inherit;font-size:12px;cursor:pointer}
.dtt-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.08))}
.dtt-button:disabled{opacity:.5;cursor:default}
.dtt-buttonPrimary{background:var(--dsw-alias-brand-primary,#4d6bfe);border-color:transparent;color:var(--dsw-alias-label-primary-foreground,#fff)}
.dtt-tags{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;padding:0;list-style:none}
.dtt-tag{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 8px;border-radius:11px;font-size:12px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.12));color:var(--dsw-alias-label-secondary,inherit);cursor:pointer}
.dtt-footer{display:flex;justify-content:flex-end;gap:8px;align-items:center;margin-top:12px}
.dtt-unsaved{font-size:12px;color:var(--dsw-alias-label-caption,inherit)}
`;
        function mountStyle() {
            const existing = document.querySelector('style[data-plugin-css="dsh-tiny-tool/settings.css"]');
            if (existing)
                existing.remove();
            const style = document.createElement('style');
            style.dataset.pluginCss = 'dsh-tiny-tool/settings.css';
            style.textContent = CSS;
            document.head.append(style);
        }
        // ─── helpers ─────────────────────────────────────────────────────────────
        function getService(ctx, name) {
            if (!ctx)
                return undefined;
            if (typeof ctx.get === 'function') {
                try {
                    return ctx.get(name);
                }
                catch { /* ignore */ }
            }
            const anyCtx = ctx;
            return anyCtx[name];
        }
        function useActiveLocale(ctx) {
            const localeSvc = getService(ctx, 'locale');
            return React.useSyncExternalStore(React.useMemo(() => (cb) => {
                if (localeSvc && typeof localeSvc.subscribe === 'function')
                    return localeSvc.subscribe(cb);
                return () => { };
            }, [localeSvc]), () => {
                if (localeSvc && typeof localeSvc.getSnapshot === 'function') {
                    const snap = localeSvc.getSnapshot();
                    const active = snap && snap.active;
                    if (typeof active === 'string' && active)
                        return active;
                }
                return typeof navigator !== 'undefined' ? String(navigator.language || '').slice(0, 2) : 'en';
            }, () => 'en');
        }
        const en = {
            toolsHint: 'Choose which tools keep their full schema — everything else is slimmed to a trimmed description plus a run/help envelope. One row per registered tool: Exempt keeps that tool’s full original schema and description; Hide removes it from the model context entirely (it stays registered and callable by name). Search filters the rows; changes apply with Save below.',
            tools: 'Tools',
            toolsError: 'Tool list unavailable.',
            noTools: 'No tools registered.',
            noMatches: 'No tools match.',
            search: 'Search tools…',
            exempt: 'Exempt',
            hide: 'Hide',
            exemptPatterns: 'Exempt patterns',
            exemptPatternsHint: 'Matching tools keep their full original schema and description instead of the slimmed envelope. Use for providers that inspect call arguments, e.g. mcp__powercontext__.*',
            exemptPatternsPlaceholder: 'e.g. mcp__powercontext__.*',
            hidePatterns: 'Hide patterns',
            hidePatternsHint: 'Matching tools are removed from the model’s context entirely — they stay registered and callable by name. Use to drop noisy tool families, e.g. gitea_.*',
            hidePatternsPlaceholder: 'e.g. gitea_.*',
            regexDocs: 'RegExp docs',
            add: 'Add',
            keepTheBasics: 'Keep basic tools',
            keepTheBasicsHint: 'Keep the fixed basic set — read, write, edit, bash, grep, glob, todo_write, skill, present, ask_user_question — fully visible without the run/help envelope.',
            save: 'Save',
            saving: 'Saving…',
            discard: 'Discard',
            unsaved: 'Unsaved changes',
            loading: 'Loading…',
            settingsUnavailable: 'Settings unavailable (namespace not registered).',
            saveFailed: 'Save failed',
        };
        const zh = {
            tools: '工具',
            toolsHint: '选择哪些工具保留完整 schema，其余工具精简为简短描述加 run/help 信封。每个已注册工具一行：勾选 Exempt（豁免）可保留该工具的完整原始 schema 与描述；勾选 Hide（隐藏）会将其完全移出模型上下文（仍已注册、可按名称调用）。搜索可过滤行，底部 Save 保存后生效。',
            toolsError: '工具列表不可用。',
            noTools: '没有已注册的工具。',
            noMatches: '没有匹配的工具。',
            search: '搜索工具…',
            exempt: '豁免',
            hide: '隐藏',
            exemptPatterns: '豁免模式',
            exemptPatternsHint: '匹配的工具保留完整原始 schema 与描述，不套用精简信封。适合会检查调用参数的提供方，例如 mcp__powercontext__.*',
            exemptPatternsPlaceholder: '例如 mcp__powercontext__.*',
            hidePatterns: '隐藏模式',
            hidePatternsHint: '匹配的工具会完全移出模型上下文（仍已注册、可按名称调用）。用于剔除嘈杂的工具族，例如 gitea_.*',
            hidePatternsPlaceholder: '例如 gitea_.*',
            regexDocs: 'RegExp 文档',
            add: '添加',
            keepTheBasics: '保留基础工具',
            keepTheBasicsHint: '保留固定的基础工具集（read、write、edit、bash、grep、glob、todo_write、skill、present、ask_user_question）完整可见，不使用 run/help 包装。',
            save: '保存',
            saving: '保存中…',
            discard: '取消',
            unsaved: '有未保存的更改',
            loading: '加载中…',
            settingsUnavailable: '设置不可用（命名空间未注册）。',
            saveFailed: '保存失败',
        };
        function useT(ctx) {
            const locale = useActiveLocale(ctx);
            const dict = String(locale || '').startsWith('zh') ? zh : en;
            return (key) => dict[key] || en[key] || String(key);
        }
        // ─── page ────────────────────────────────────────────────────────────────
        function useTools(ctx) {
            const [tools, setTools] = React.useState([]);
            const [error, setError] = React.useState('');
            React.useEffect(() => {
                const connection = getService(ctx, 'connection');
                const rpc = connection && connection.rpc;
                const call = rpc && typeof rpc.call === 'function' ? rpc.call.bind(rpc) : undefined;
                if (!call) {
                    setError('connection unavailable');
                    return;
                }
                let cancelled = false;
                call('/api', 'tinyTool/tools', { args: {} })
                    .then((answer) => {
                    if (cancelled)
                        return;
                    if (!answer || answer.ok !== true) {
                        throw new Error((answer && answer.error && answer.error.message) || 'failed');
                    }
                    const value = answer.value;
                    const list = Array.isArray(value) ? value : Array.isArray(value && value.tools) ? value.tools : [];
                    setTools(list
                        .map((tool) => ({
                        name: typeof tool === 'string' ? tool : String((tool && tool.name) || ''),
                        description: typeof tool === 'string' ? '' : String((tool && tool.description) || ''),
                    }))
                        .filter((tool) => tool.name !== ''));
                })
                    .catch((err) => {
                    if (!cancelled)
                        setError(err instanceof Error ? err.message : String(err));
                });
                return () => { cancelled = true; };
            }, [ctx]);
            return { tools, error };
        }
        function SettingsPage({ ctx }) {
            const t = useT(ctx);
            const forms = getService(ctx, 'configForms');
            const scope = React.useMemo(() => (forms && typeof forms.get === 'function' ? forms.get(NS) : undefined), [forms]);
            const [snapshot, setSnapshot] = React.useState(null);
            const [draft, setDraft] = React.useState(null);
            const [saving, setSaving] = React.useState(false);
            const [error, setError] = React.useState('');
            const [exemptInput, setExemptInput] = React.useState('');
            const [hideInput, setHideInput] = React.useState('');
            const [search, setSearch] = React.useState('');
            const { tools, error: toolsError } = useTools(ctx);
            React.useEffect(() => {
                if (!scope)
                    return;
                setSnapshot(scope.getSnapshot());
                const unsubscribe = scope.subscribe(() => setSnapshot(scope.getSnapshot()));
                return unsubscribe;
            }, [scope]);
            React.useEffect(() => {
                const value = snapshot && snapshot.value;
                if (!value) {
                    setDraft({ exemptTools: [], exemptPatterns: [], hideTools: [], hidePatterns: [], keepTheBasics: true });
                    return;
                }
                setDraft({
                    exemptTools: Array.isArray(value.exemptTools) ? value.exemptTools.slice() : [],
                    exemptPatterns: Array.isArray(value.exemptPatterns) ? value.exemptPatterns.slice() : [],
                    hideTools: Array.isArray(value.hideTools) ? value.hideTools.slice() : [],
                    hidePatterns: Array.isArray(value.hidePatterns) ? value.hidePatterns.slice() : [],
                    keepTheBasics: typeof value.keepTheBasics === 'boolean' ? value.keepTheBasics : true,
                });
            }, [snapshot]);
            const dirty = !!(draft && snapshot && snapshot.value && (JSON.stringify(draft.exemptTools) !== JSON.stringify(snapshot.value.exemptTools ?? []) ||
                JSON.stringify(draft.exemptPatterns) !== JSON.stringify(snapshot.value.exemptPatterns ?? []) ||
                JSON.stringify(draft.hideTools) !== JSON.stringify(snapshot.value.hideTools ?? []) ||
                JSON.stringify(draft.hidePatterns) !== JSON.stringify(snapshot.value.hidePatterns ?? []) ||
                draft.keepTheBasics !== (typeof snapshot.value.keepTheBasics === 'boolean' ? snapshot.value.keepTheBasics : true)));
            const blocked = !dirty || saving || !draft || !snapshot || snapshot.writable === false || snapshot.status !== 'ready';
            const toggle = (field, name, on) => {
                const key = field === 'exempt' ? 'exemptTools' : 'hideTools';
                setDraft((d) => {
                    if (!d)
                        return d;
                    const list = d[key];
                    const next = on
                        ? (list.includes(name) ? list : [...list, name])
                        : list.filter((x) => x !== name);
                    return { ...d, [key]: next };
                });
            };
            const save = async () => {
                if (!draft || blocked || !scope)
                    return;
                setError('');
                setSaving(true);
                try {
                    const payload = { ...(snapshot.value || {}), ...draft };
                    delete payload.exemptPrefixes;
                    delete payload.hideToolsPatterns;
                    const accepted = await scope.mutate([{ op: 'set', path: [], value: payload }], snapshot.revision);
                    if (!accepted)
                        setError(t('saveFailed'));
                }
                catch (err) {
                    setError(err instanceof Error ? err.message : String(err));
                }
                finally {
                    setSaving(false);
                }
            };
            const discard = () => {
                const value = snapshot && snapshot.value;
                if (!value)
                    return;
                setDraft({
                    exemptTools: Array.isArray(value.exemptTools) ? value.exemptTools.slice() : [],
                    exemptPatterns: Array.isArray(value.exemptPatterns) ? value.exemptPatterns.slice() : [],
                    hideTools: Array.isArray(value.hideTools) ? value.hideTools.slice() : [],
                    hidePatterns: Array.isArray(value.hidePatterns) ? value.hidePatterns.slice() : [],
                    keepTheBasics: typeof value.keepTheBasics === 'boolean' ? value.keepTheBasics : true,
                });
                setError('');
            };
            const addPattern = (field, value, clear) => {
                const pattern = value.trim();
                if (!pattern)
                    return;
                setDraft((d) => d && !d[field].includes(pattern) ? { ...d, [field]: [...d[field], pattern] } : d);
                clear();
            };
            const removePattern = (field, pattern) => {
                setDraft((d) => d ? { ...d, [field]: d[field].filter((x) => x !== pattern) } : d);
            };
            if (!snapshot)
                return React.createElement('p', { className: 'dtt-help' }, t('loading'));
            if (snapshot.status === 'unavailable') {
                return React.createElement('p', { className: 'dtt-error' }, t('settingsUnavailable'));
            }
            if (!draft)
                return React.createElement('p', { className: 'dtt-help' }, t('loading'));
            const needle = search.trim().toLowerCase();
            const filtered = needle
                ? tools.filter((tool) => (tool.name || '').toLowerCase().includes(needle) ||
                    (tool.description || '').toLowerCase().includes(needle))
                : tools;
            const row = (tool) => React.createElement('tr', { key: tool.name }, React.createElement('td', null, React.createElement('div', { className: 'dtt-name' }, tool.name), tool.description ? React.createElement('div', { className: 'dtt-meta' }, tool.description) : null), React.createElement('td', { className: 'dtt-colCheck' }, React.createElement('input', {
                type: 'checkbox',
                checked: draft.exemptTools.includes(tool.name),
                title: t('exempt'),
                'aria-label': `${t('exempt')} ${tool.name}`,
                onChange: (e) => toggle('exempt', tool.name, e.currentTarget.checked),
            })), React.createElement('td', { className: 'dtt-colCheck' }, React.createElement('input', {
                type: 'checkbox',
                checked: draft.hideTools.includes(tool.name),
                title: t('hide'),
                'aria-label': `${t('hide')} ${tool.name}`,
                onChange: (e) => toggle('hide', tool.name, e.currentTarget.checked),
            })));
            return React.createElement('div', { className: 'dtt-root' }, React.createElement('hr', { className: 'dtt-divider' }), React.createElement('section', { className: 'dtt-section' }, React.createElement('h3', { className: 'dtt-sectionTitle' }, t('tools')), React.createElement('hr', { className: 'dtt-divider' }), React.createElement('p', { className: 'dtt-hint' }, t('toolsHint')), React.createElement('div', { className: 'dtt-toolbar' }, React.createElement('input', {
                className: 'dtt-input',
                value: search,
                placeholder: t('search'),
                'aria-label': t('search'),
                onChange: (e) => setSearch(e.currentTarget.value),
            })), toolsError
                ? React.createElement('p', { className: 'dtt-error' }, toolsError)
                : tools.length === 0
                    ? React.createElement('p', { className: 'dtt-hint' }, t('noTools'))
                    : filtered.length === 0
                        ? React.createElement('p', { className: 'dtt-hint' }, t('noMatches'))
                        : React.createElement('div', { className: 'dtt-scroll' }, React.createElement('table', { className: 'dtt-table' }, React.createElement('thead', null, React.createElement('tr', null, React.createElement('th', null, t('tools')), React.createElement('th', { className: 'dtt-colCheck' }, t('exempt')), React.createElement('th', { className: 'dtt-colCheck' }, t('hide')))), React.createElement('tbody', null, filtered.map(row))))), React.createElement('div', { className: 'dtt-list' }, React.createElement('div', { className: 'dtt-row' }, React.createElement('div', { className: 'dtt-rowStack' }, React.createElement('div', { className: 'dtt-rowName' }, t('exemptPatterns')), React.createElement('div', { className: 'dtt-rowMeta' }, t('exemptPatternsHint'), ' ', React.createElement('a', { className: 'dtt-link', href: REGEX_DOCS, target: '_blank', rel: 'noreferrer' }, t('regexDocs'))), React.createElement('div', { className: 'dtt-toolbar' }, React.createElement('input', {
                className: 'dtt-input',
                value: exemptInput,
                placeholder: t('exemptPatternsPlaceholder'),
                onChange: (e) => setExemptInput(e.currentTarget.value),
                onKeyDown: (e) => { if (e.key === 'Enter') {
                    e.preventDefault();
                    addPattern('exemptPatterns', exemptInput, () => setExemptInput(''));
                } },
            }), React.createElement('button', { type: 'button', className: 'dtt-button', onClick: () => addPattern('exemptPatterns', exemptInput, () => setExemptInput('')) }, t('add'))), React.createElement('ul', { className: 'dtt-tags' }, draft.exemptPatterns.map((pattern) => React.createElement('li', { key: pattern, className: 'dtt-tag', onClick: () => removePattern('exemptPatterns', pattern) }, `× ${pattern}`))))), React.createElement('div', { className: 'dtt-row' }, React.createElement('div', { className: 'dtt-rowStack' }, React.createElement('div', { className: 'dtt-rowName' }, t('hidePatterns')), React.createElement('div', { className: 'dtt-rowMeta' }, t('hidePatternsHint'), ' ', React.createElement('a', { className: 'dtt-link', href: REGEX_DOCS, target: '_blank', rel: 'noreferrer' }, t('regexDocs'))), React.createElement('div', { className: 'dtt-toolbar' }, React.createElement('input', {
                className: 'dtt-input',
                value: hideInput,
                placeholder: t('hidePatternsPlaceholder'),
                onChange: (e) => setHideInput(e.currentTarget.value),
                onKeyDown: (e) => { if (e.key === 'Enter') {
                    e.preventDefault();
                    addPattern('hidePatterns', hideInput, () => setHideInput(''));
                } },
            }), React.createElement('button', { type: 'button', className: 'dtt-button', onClick: () => addPattern('hidePatterns', hideInput, () => setHideInput('')) }, t('add'))), React.createElement('ul', { className: 'dtt-tags' }, draft.hidePatterns.map((pattern) => React.createElement('li', { key: pattern, className: 'dtt-tag', onClick: () => removePattern('hidePatterns', pattern) }, `× ${pattern}`))))), React.createElement('div', { className: 'dtt-row' }, React.createElement('div', { className: 'dtt-rowText' }, React.createElement('div', { className: 'dtt-rowName' }, t('keepTheBasics')), React.createElement('div', { className: 'dtt-rowMeta' }, t('keepTheBasicsHint'))), React.createElement('button', {
                type: 'button',
                role: 'switch',
                className: 'dtt-switch',
                'aria-checked': draft.keepTheBasics,
                'aria-label': t('keepTheBasics'),
                onClick: () => setDraft({ ...draft, keepTheBasics: !draft.keepTheBasics }),
            }, React.createElement('span', { className: 'dtt-switchThumb' })))), React.createElement('div', { className: 'dtt-footer' }, dirty ? React.createElement('span', { className: 'dtt-unsaved' }, t('unsaved')) : null, React.createElement('button', {
                type: 'button',
                className: 'dtt-button',
                disabled: !dirty || saving,
                onClick: discard,
            }, t('discard')), React.createElement('button', {
                type: 'button',
                className: 'dtt-button dtt-buttonPrimary',
                disabled: blocked,
                onClick: save,
            }, saving ? t('saving') : t('save'))), error ? React.createElement('p', { className: 'dtt-error', role: 'alert' }, error) : null);
        }
        function TinyToolSettingsPage({ ctx }) {
            return React.createElement(SettingsPage, { ctx });
        }
        function apply(ctx) {
            mountStyle();
            const slots = getService(ctx, 'slots');
            if (slots && typeof slots.inject === 'function') {
                try {
                    // The Plugins page renders a bundle's own configuration in
                    // `plugins.bundle.config`, keyed by the package name, between the
                    // bundle description and its rows (view: 'page' only).
                    slots.inject('plugins.bundle.config', () => slots.register({
                        name: 'plugins.bundle.config',
                        key: 'dsh-tiny-tool',
                        locale: NS,
                        inject: () => ({ ctx }),
                    }, () => React.createElement(TinyToolSettingsPage, { ctx })));
                }
                catch (err) {
                    console.error('[dsh-tiny-tool] settings registration error:', err);
                }
            }
        }
        return { apply, inject: ['slots', 'locale', 'configForms'] };
    },
});
export {};
//# sourceMappingURL=index.js.map