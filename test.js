import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import detectIndent from './index.js';

/* eslint-disable unicorn/prefer-string-repeat -- The expected values below are the literal indent strings under test, so they read better spelled out than as `' '.repeat(4)`. */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const getFile = file => fs.readFileSync(path.join(__dirname, file), 'utf8');

test('return indentation stats for spaces', () => {
	const stats = detectIndent(getFile('fixture/space.js'));
	assert.deepEqual(stats, {
		amount: 4,
		indent: '    ',
		type: 'space',
	});
});

test('return indentation stats for multiple tabs', () => {
	const stats = detectIndent(getFile('fixture/tab-four.js'));
	assert.deepEqual(stats, {
		amount: 4,
		indent: '\t\t\t\t',
		type: 'tab',
	});
});

test('return indentation stats for tabs', () => {
	const stats = detectIndent(getFile('fixture/tab.js'));
	assert.deepEqual(stats, {
		amount: 1,
		indent: '\t',
		type: 'tab',
	});
});

test('return indentation stats for equal tabs and spaces', () => {
	const indent = detectIndent(getFile('fixture/mixed-tab.js'));
	assert.deepEqual(indent, {
		amount: 1,
		indent: '\t',
		type: 'tab',
	});
});

test('detect the indent of a file with mostly spaces', () => {
	const stats = detectIndent(getFile('fixture/mixed-space.js'));
	assert.equal(stats.indent, '    ');
});

test('return indentation stats for mostly spaces', () => {
	const stats = detectIndent(getFile('fixture/mixed-space.js'));
	assert.deepEqual(stats, {
		amount: 4,
		indent: '    ',
		type: 'space',
	});
});

test('detect the indent of a weirdly indented vendor prefixed CSS', () => {
	const stats = detectIndent(getFile('fixture/vendor-prefixed-css.css'));
	assert.equal(stats.indent, '    ');
});

test('return indentation stats for various spaces', () => {
	const stats = detectIndent(getFile('fixture/vendor-prefixed-css.css'));
	assert.deepEqual(stats, {
		amount: 4,
		indent: '    ',
		type: 'space',
	});
});

test('return `0` when there is no indentation', () => {
	assert.equal(detectIndent('<ul></ul>').amount, 0);
});

test('return indentation stats for no indentation', () => {
	const stats = detectIndent('<ul></ul>');
	assert.deepEqual(stats, {
		amount: 0,
		indent: '',
		type: undefined,
	});
});

test('return indentation stats for fifty-fifty indented files with spaces first', () => {
	const stats = detectIndent(getFile('fixture/fifty-fifty-space-first.js'));
	assert.deepEqual(stats, {
		amount: 4,
		indent: '    ',
		type: 'space',
	});
});

test('return indentation stats for fifty-fifty indented files with tabs first', () => {
	const stats = detectIndent(getFile('fixture/fifty-fifty-tab-first.js'));
	assert.deepEqual(stats, {
		amount: 1,
		indent: '	',
		type: 'tab',
	});
});

test('return indentation stats for indented files with spaces and tabs last', () => {
	const stats = detectIndent(getFile('fixture/space-tab-last.js'));
	assert.deepEqual(stats, {
		amount: 1,
		indent: '	',
		type: 'tab',
	});
});

test('detect the indent of a file with single line comments', () => {
	const stats = detectIndent(getFile('fixture/single-space-ignore.js'));
	assert.deepEqual(stats, {
		amount: 4,
		indent: '    ',
		type: 'space',
	});
});

test('return indentations status for indented files with single spaces only', () => {
	const stats = detectIndent(getFile('fixture/single-space-only.js'));
	assert.deepEqual(stats, {
		amount: 1,
		indent: ' ',
		type: 'space',
	});
});

test('detect the indent of nested JSON', () => {
	const json = {
		name: 'unicorn',
		scripts: {
			test: 'xo',
			build: 'tsc',
		},
		files: [
			'index.js',
			'index.d.ts',
		],
		nested: {
			deep: {
				deeper: [
					true,
				],
			},
		},
	};

	const indents = [' ', '  ', '   ', '    ', '\t'];
	assert.deepEqual(indents.map(indent => detectIndent(JSON.stringify(json, undefined, indent)).indent), indents);
});

test('detect the indent of a file with many repeats after a single indent', () => {
	const stats = detectIndent(getFile('fixture/long-repeat.js'));
	assert.equal(stats.amount, 4);
});

test('multi-line comments should not affect indent detection', () => {
	const originalCode = `interface Test {
    a: boolean
    b: boolean
    c: boolean
    d: boolean
    e: boolean
    f: boolean
}`;

	const codeWithComments = `interface Test {
    // a
    a: boolean
    // b
    b: boolean
    // c
    c: boolean
    // d
    d: boolean
    // d
    e: boolean
    /**
     * multi-line comment
     */
    f: boolean
}`;

	const originalIndent = detectIndent(originalCode);
	const commentIndent = detectIndent(codeWithComments);

	assert.equal(originalIndent.amount, 4);
	assert.equal(commentIndent.amount, 4);
	assert.equal(originalIndent.type, commentIndent.type);
});

test('aligned JSDoc comments should not affect indent detection', () => {
	const code = `/**
 * JSDoc comment
 * @param {string} param
 * @returns {boolean}
 */
function test() {
    return true;
}`;

	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

test('single-space alignment in comments should be ignored', () => {
	const code = `function test() {
    const obj = {
        // Comment aligned
         key: 'value', // Single space alignment
        other: 'value'
    };
}`;

	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

test('mixed tabs and spaces with single-space alignment should detect tabs', () => {
	const code = `{
	key: value,
	 other: value, // single space + content
	nested: {
		deep: true
	}
}`;

	const result = detectIndent(code);
	assert.equal(result.amount, 1);
	assert.equal(result.type, 'tab');
});

test('handle empty string', () => {
	const stats = detectIndent('');
	assert.deepEqual(stats, {
		amount: 0,
		indent: '',
		type: undefined,
	});
});

test('detect 2-space indentation', () => {
	const code = `module.exports = {
  name: 'test',
  nested: {
    deep: {
      a: 1,
      b: 2,
    },
  },
};`;

	const result = detectIndent(code);
	assert.equal(result.amount, 2);
	assert.equal(result.type, 'space');
});

test('handle CRLF line endings', () => {
	const code = 'function test() {\r\n    return true;\r\n}\r\n';
	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

test('blank lines with CRLF line endings should not affect indent detection', () => {
	const code = `function test() {
  if (condition) {
    a();

    b();

    c();

    d();

    e();
  }
}`;

	const expected = {
		amount: 2,
		indent: '  ',
		type: 'space',
	};

	assert.deepEqual(detectIndent(code), expected);
	assert.deepEqual(detectIndent(code.replaceAll('\n', '\r\n')), expected);
});

test('detect indent in deeply nested code', () => {
	const code = `if (a) {
    if (b) {
        if (c) {
            if (d) {
                if (e) {
                    deep();
                }
            }
        }
    }
}`;

	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

test('detect indent with sparse indentation', () => {
	const code = `#ifndef HEADER_H
#define HEADER_H

typedef struct {
    int x;
    int y;
} Point;

#define MAX 100
#define MIN 0

extern void init();
extern void cleanup();

#endif`;

	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

test('continuation/alignment lines should not override real indent when outnumbered', () => {
	const code = `function test(argumentOne,
               argumentTwo) {
    const a = 1;
    const b = 2;
    const c = 3;
    if (a) {
        return b;
    }
    return c;
}`;

	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

test('detect 3-space indentation', () => {
	const code = `function test() {
   if (condition) {
      doSomething();
      if (nested) {
         deepCall();
      }
   }
}`;

	const result = detectIndent(code);
	assert.equal(result.amount, 3);
	assert.equal(result.type, 'space');
});

test('handle minimal signal with only one indent transition', () => {
	const code = `if (true) {
    return 1;
}`;

	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

test('handle whitespace-only lines', () => {
	const stats = detectIndent('    \n    \n    \n');
	assert.deepEqual(stats, {
		amount: 4,
		indent: '    ',
		type: 'space',
	});
});

test('handle file starting already indented', () => {
	const code = `    function inner() {
        return true;
    }`;

	const result = detectIndent(code);
	assert.equal(result.amount, 4);
	assert.equal(result.type, 'space');
});

/* eslint-enable unicorn/prefer-string-repeat */
