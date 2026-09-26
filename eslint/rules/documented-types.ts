/**
 * A `@param` or `@returns` without a type asks the reader to guess.
 * The type goes in braces, and it names a shape: `any`, `unknown` and `*` do not.
 */
import type {Rule} from "eslint";
import type {Comment} from "estree";

/** The asterisk a block comment's lines are drawn with, which is not part of what was said. */
const DRAWN_MARGIN: RegExp = /^\s*\*?/;

/** A `@param` or `@returns` tag, and whatever was written after the tag name. */
const TAG_OPEN: RegExp = /^@(param|returns|return)\b\s*(.*)$/;

/** Whitespace between one word and the next. */
const BETWEEN_WORDS: RegExp = /\s+/;

/** `any`, `unknown` and `*`, which name no shape a reader can check. */
const LOOSE_TYPE: RegExp = /^\*$|\b(?:any|unknown)\b/;

/**
 * Reads the `{type}` a tag opens with, when one was written.
 * @param {string} text What follows the tag name
 * @returns {{type?: string; rest: string}} The type, when the tag wrote one, and what follows it
 */
function splitType(text: string): {type?: string; rest: string} {
	const body = text.trimStart();
	let split: {type?: string; rest: string} = {rest: body};

	if (body.startsWith("{")) {
		let depth = 0;
		let taken = "";
		let open = true;

		for (const char of body) {
			if (open) {
				taken += char;

				if (char === "{") {
					depth += 1;
				} else if (char === "}") {
					depth -= 1;
				}

				if (depth === 0) {
					open = false;
				}
			}
		}

		const type = taken.slice(1, -1).trim();

		if (!open && type !== "") {
			split = {type, rest: body.slice(taken.length).trim()};
		}
	}

	return split;
}

/**
 * Reads the parameter name a `@param` documents, ignoring optional brackets.
 * @param {string} rest What follows the type, or the whole tag when it has no type
 * @returns {string} The name, or an empty string when none was written
 */
function paramName(rest: string): string {
	const [word = ""] = rest.trim().split(BETWEEN_WORDS);
	let name = word;

	if (name.startsWith("[")) {
		name = name.slice(1);
	}

	if (name.endsWith("]")) {
		name = name.slice(0, -1);
	}

	const [bare = ""] = name.split("=");

	return bare;
}

/**
 * Collects `@param` and `@returns` tags, joining a type that runs past the line it opened on.
 * @param {Comment} comment The block comment
 * @returns {Array<{tag: "param" | "returns"; text: string; line: number}>} The tags, in the order they were written
 */
function tagsOf(comment: Comment): Array<{tag: "param" | "returns"; text: string; line: number}> {
	const start = comment.loc?.start.line ?? 1;
	const found: Array<{tag: "param" | "returns"; text: string; line: number}> = [];
	let pending: {tag?: "param" | "returns"; text: string; line: number} = {text: "", line: 0};

	for (const [offset, line] of comment.value.split("\n").entries()) {
		const said = line.replace(DRAWN_MARGIN, "").trim();
		const opened = TAG_OPEN.exec(said);

		if (opened) {
			if (pending.tag) {
				found.push({tag: pending.tag, text: pending.text, line: pending.line});
			}

			const [, rawTag = "", rest = ""] = opened;

			pending = {tag: rawTag === "param" ? "param" : "returns", text: rest, line: start + offset};
		} else if (pending.tag && said.startsWith("@")) {
			found.push({tag: pending.tag, text: pending.text, line: pending.line});
			pending = {text: "", line: 0};
		} else if (pending.tag && said !== "") {
			pending = {...pending, text: `${pending.text} ${said}`};
		}
	}

	if (pending.tag) {
		found.push({tag: pending.tag, text: pending.text, line: pending.line});
	}

	return found;
}

/**
 * Asks about one tag that is missing a type, or that names `any` or `*`.
 * @param {Rule.RuleContext} context The rule context
 * @param {{tag: "param" | "returns"; text: string; line: number}} tag The tag
 */
function reportTag(context: Rule.RuleContext, tag: {tag: "param" | "returns"; text: string; line: number}): void {
	const typed = splitType(tag.text);
	const name = paramName(typed.type ? typed.rest : tag.text);
	const at = {line: tag.line, column: 0};

	if (!typed.type && tag.tag === "param") {
		context.report({loc: {start: at, end: at}, messageId: "missingParam", data: {name}});
	} else if (!typed.type) {
		context.report({loc: {start: at, end: at}, messageId: "missingReturns"});
	} else if (LOOSE_TYPE.test(typed.type)) {
		context.report({loc: {start: at, end: at}, messageId: "looseType", data: {written: typed.type}});
	}
}

/**
 * Reads one block comment and asks about its `@param` and `@returns` tags.
 * @param {Rule.RuleContext} context The rule context
 * @param {Comment} comment The comment
 */
function inspectComment(context: Rule.RuleContext, comment: Comment): void {
	if (comment.type === "Block") {
		for (const tag of tagsOf(comment)) {
			reportTag(context, tag);
		}
	}
}

/** Asks `@param` and `@returns` to name a strict type, in braces. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		docs: {description: "Requires a strict type, in braces, on @param and @returns"},
		messages: {
			missingParam: "Name the type of @param {{name}} in braces.",
			missingReturns: "Name the type of @returns in braces.",
			looseType: "{{written}} is not a strict type. Name the shape."
		},
		schema: []
	},

	/**
	 * Reads every block comment and asks about `@param` and `@returns` tags with no strict type.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkDocumentedTypes(context: Rule.RuleContext): Rule.RuleListener {
		return {
			/**
			 * Reads every block comment in the file.
			 */
			Program: function inspectProgramComments(): void {
				for (const comment of context.sourceCode.getAllComments()) {
					inspectComment(context, comment);
				}
			}
		};
	}
};

export default rule;
