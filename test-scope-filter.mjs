/**
 * Test: verify scope filter behavior with scoped carrier (mimicking pipeline).
 */
import { Context } from '@deepseek-ai/cordis';
import { scopeOf, scopeTarget } from '@deepseek-ai/dsh-scope';

const received = [];

// 1. Create root context (no scope tag)
const root = new Context();

// 2. Register a hook on the ROOT context (untagged listener - should be global)
root.on('tools/pre-execute', (exec, next) => {
    received.push({ source: 'root-hook', name: exec.name, scopeOfThis: scopeOf(root) });
    return next();
}, { prepend: true });

// 3. Create a scoped child context (simulating an agent scope)
const agentScope = 'agent-123';
const scopedChild = root.extend({ scope: agentScope });

// 4. Fire an event from the SCOPED child with a scopeTarget carrier
// The pipeline uses: scopeTarget(this.tools, exec.agent)
const carrier = scopeTarget({ id: 'tools-service' }, agentScope);

try {
    const result = await scopedChild.waterfall(
        carrier,
        'tools/pre-execute',
        { name: 'web_search' },
        () => Promise.resolve({ kind: 'allow' })
    );
    console.log('Event fired from scoped child, result:', JSON.stringify(result));
} catch (e) {
    console.error('Error firing event:', e.message);
}

// 5. Check if the hook received the event
console.log('Hook received events:', JSON.stringify(received, null, 2));

if (received.length > 0 && received[0].source === 'root-hook') {
    console.log('PASS: Untagged hook on root received event from scoped child');
    process.exit(0);
} else {
    console.log('FAIL: Untagged hook did NOT receive event from scoped child');
    process.exit(1);
}
