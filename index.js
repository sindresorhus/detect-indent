// Detect either spaces or tabs but not both to properly handle tabs for indentation and spaces for alignment
const INDENT_REGEX = /^(?:(?<space> )+|\t+)/v;

const INDENT_TYPE_SPACE = 'space';
const INDENT_TYPE_TAB = 'tab';

// Helper function to check if we should ignore single space patterns
function shouldIgnoreSingleSpace(ignoreSingleSpaces, indentType, value) {
	return ignoreSingleSpaces && indentType === INDENT_TYPE_SPACE && value === 1;
}

/**
Make a Map that counts how many indents/unindents have occurred for a given size and how many lines follow a given indentation.

The key is a concatenation of the indentation type (s = space and t = tab) and the size of the indents/unindents.

```
indents = {
	t3: [1, 0],
	t4: [1, 5],
	s5: [1, 0],
	s12: [1, 0],
}
```

@param {string[]} lines - The lines to scan for indents.
@param {boolean} ignoreSingleSpaces - Whether to skip single-space indents and single-space changes, to avoid false positives from comment and value alignment.
*/
function makeIndentsMap(lines, ignoreSingleSpaces) {
	const indents = new Map();

	// Remember the size of previous line's indentation
	let previousSize = 0;
	let previousIndentType;

	// Indents key (indent type + size of the indents/unindents)
	let key;

	for (const line of lines) {
		if (!line) {
			// Ignore empty lines
			continue;
		}

		const matches = INDENT_REGEX.exec(line);

		if (matches === null) {
			previousSize = 0;
			previousIndentType = '';
		} else {
			const indent = matches[0].length;
			const indentType = matches.groups.space ? INDENT_TYPE_SPACE : INDENT_TYPE_TAB;

			// Ignore single space unless it's the only indent detected to prevent common false positives
			if (shouldIgnoreSingleSpace(ignoreSingleSpaces, indentType, indent)) {
				continue;
			}

			if (indentType !== previousIndentType) {
				previousSize = 0;
			}

			previousIndentType = indentType;

			let use = 1;
			let weight = 0;

			const indentDifference = indent - previousSize;
			previousSize = indent;

			// Previous line has same indent?
			if (indentDifference === 0) {
				// Not a new "use" of the current indent:
				use = 0;
				// But do add a bit to it for breaking ties:
				weight = 1;
				// We use the key from the previous loop
			} else {
				const absoluteIndentDifference = Math.abs(indentDifference);

				// Ignore single space changes when ignoreSingleSpaces is true
				// This prevents common false positives from things like aligned comments
				if (shouldIgnoreSingleSpace(ignoreSingleSpaces, indentType, absoluteIndentDifference)) {
					continue;
				}

				key = encodeIndentsKey(indentType, absoluteIndentDifference);
			}

			// Update the stats
			const entry = indents.get(key);
			indents.set(key, entry === undefined ? [1, 0] : [entry[0] + use, entry[1] + weight]);

			// A second distinct indent means we will discard this map and scan again.
			if (!ignoreSingleSpaces && indents.size > 1) {
				break;
			}
		}
	}

	return indents;
}

// Encode the indent type and amount as a string (e.g. 's4') for use as a compound key in the indents Map.
function encodeIndentsKey(indentType, indentAmount) {
	const typeCharacter = indentType === INDENT_TYPE_SPACE ? 's' : 't';
	return typeCharacter + String(indentAmount);
}

// Extract the indent type and amount from a key of the indents Map.
function decodeIndentsKey(indentsKey) {
	const type = indentsKey[0] === 's' ? INDENT_TYPE_SPACE : INDENT_TYPE_TAB;

	const amount = Number(indentsKey.slice(1));

	return {type, amount};
}

// Return the key (e.g. 's4') from the indents Map that represents the most common indent,
// or return undefined if there are no indents.
function getMostUsedKey(indents) {
	let result;
	let maxUsed = 0;
	let maxWeight = 0;

	for (const [key, [usedCount, weight]] of indents) {
		const isBetterFit = usedCount > maxUsed || (usedCount === maxUsed && weight > maxWeight);

		if (!isBetterFit) {
			continue;
		}

		maxUsed = usedCount;
		maxWeight = weight;
		result = key;
	}

	return result;
}

function makeIndentString(type, amount) {
	const indentCharacter = type === INDENT_TYPE_SPACE ? ' ' : '\t';
	return indentCharacter.repeat(amount);
}

export default function detectIndent(string) {
	if (typeof string !== 'string') {
		throw new TypeError('Expected a string');
	}

	const lines = string.split(/\r?\n/v);

	// Check for a single kind of indent, including single space indents
	// If there is more than one kind of indent, run again while skipping single space indents to avoid common edge cases (e.g. code comments)
	let indents = makeIndentsMap(lines, false);
	if (indents.size > 1) {
		indents = makeIndentsMap(lines, true);
	}

	const keyOfMostUsedIndent = getMostUsedKey(indents);

	let type;
	let amount = 0;
	let indent = '';

	if (keyOfMostUsedIndent !== undefined) {
		({type, amount} = decodeIndentsKey(keyOfMostUsedIndent));
		indent = makeIndentString(type, amount);
	}

	return {
		amount,
		type,
		indent,
	};
}
