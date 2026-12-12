/**
 * Standalone test: verify that hooks registered on a parent context receive
 * events fired from a child context (mimicking plugin vs executor scenario).
 */
import { Context } from '@deepseek-ai/cordis';

const received = [];

// 1. Create root context
const root = new Context();

// 2. Register a hook on the ROOT context (simulating our plugin registering on its ctx)
root.on('tools/pre-execute', (exec, next) => {
    received.push({ source: 'root-hook', name: exec.name });
    return next();
}, { prepend: true });

// 3. Create a child context (simulating the executor's fiber context)
const child = root.extend({ fiber: 'executor-fiber' });

// 4. Fire an event from the CHILD context (simulating pipeline.waterfall)
try {
    const result = await child.waterfall(
        { id: 'carrier' },
        'tools/pre-execute',
        { name: 'web_search' },
        () => Promise.resolve({ kind: 'allow' })
    );
    console.log('Event fired from child context, result:', JSON.stringify(result));
} catch (e) {
    console.error('Error firing event:', e.message);
}

// 5. Check if the hook received the event
console.log('Hook received events:', JSON.stringify(received, null, 2));

if (received.length > 0 && received[0].source === 'root-hook') {
    console.log('PASS: Hook on parent context received event from child context');
    process.exit(0);
} else {
    console.log('FAIL: Hook did NOT receive event from child context');
    process.exit(1);
}
