/**
 * A raw control is a component somebody drew by hand.
 * Starwind already has the button, the field, the dialog and the alert, with the variants and the accessible roles filled in.
 * One rule rewrites the tag to that component and drops the class or role that was only standing in for it.
 * The other asks for Field when a div is only wrapping a label and a control.
 */
import type {Rule} from "eslint";
import {splitClassNames, utilityOf} from "#lib/classes.ts";
import type {TaggedNode} from "#lib/types/markup.ts";
import type {ComponentChoice, Edit, FieldPart, FieldShape, ParsedElement, Span, StaticText} from "#lib/types/starwind.ts";

/** The component a native tag should have been, when the name is the whole decision. */
const NATIVE_COMPONENTS: Record<string, string> = {
	button: "Button",
	textarea: "Textarea",
	select: "Select",
	label: "Label",
	dialog: "Dialog"
};

/** Input types that are a different Starwind control than Input. */
const INPUT_COMPONENTS: Record<string, string> = {
	checkbox: "Checkbox",
	radio: "RadioGroupItem"
};

/** Input types Starwind does not replace with a control. */
const SKIPPED_INPUT_TYPES: Set<string> = new Set(["hidden", "file"]);

/** A role that names a Starwind overlay or notice rather than a native element. */
const ROLE_COMPONENTS: Record<string, string> = {
	alert: "Alert",
	alertdialog: "AlertDialog",
	dialog: "Dialog"
};

/** Class utilities that style a link as a button. */
const BUTTON_UTILITIES: Set<string> = new Set(["btn", "button"]);

/** Attributes that carry a class list. */
const CLASS_ATTRIBUTES: Set<string> = new Set(["class", "className"]);

/** An HTML tag: a lowercase name, with no dots and no capitals. */
const HTML_TAG: RegExp = /^[a-z][a-z0-9-]*$/;

/** Installed Starwind source, whose own markup is the control the rule is asking for. */
const STARWIND_SOURCE: RegExp = /(?:^|\/)components\/starwind\//;

/** A backslash, which is how Windows writes a directory boundary. */
const WINDOWS_SEPARATOR: RegExp = /\\/g;

/** The length of `<`, so a name read from an opening tag starts one character in. */
const OPEN_PREFIX = 1;

/** The length of `</`, so a name read from a closing tag starts two characters in. */
const CLOSE_PREFIX = 2;

/** Tags that label a control, including a Starwind label already composed inside a div. */
const FIELD_LABELS: Set<string> = new Set(["label", "Label", "FieldLabel"]);

/** Text controls a FieldControl replaces, besides a plain input. */
const FIELD_TEXT_CONTROLS: Set<string> = new Set(["Input", "textarea", "Textarea", "select", "Select", "FieldControl"]);

/** Choice controls that belong in FieldItem rather than FieldControl. */
const FIELD_CHECK_CONTROLS: Set<string> = new Set(["Checkbox", "RadioGroupItem"]);

/** Tags the field suggestion rewrites, so the component rule leaves them to that report. */
const FIELD_REWRITES: Set<string> = new Set(["label", "Label", "input", "Input", "textarea", "Textarea", "select", "Select"]);

/** Input types that are a checkbox or a radio rather than a text control. */
const CHECK_INPUT_TYPES: Set<string> = new Set(["checkbox", "radio"]);

/** A name safe to copy onto Field without breaking the tag. */
const FIELD_NAME: RegExp = /^[A-Za-z_][\w.-]*$/;

/** Node types whose value is a static string. */
const STATIC_TEXT_TYPES: Set<string> = new Set(["Literal", "SvelteLiteral", "VLiteral", "AttributeValue"]);

/**
 * Names the Starwind control an input should have been, from its type.
 * @param {string} type The input type, or an empty string when none was written
 * @returns {string} The component name, or an empty string when the input should stay native
 */
function componentForInput(type: string): string {
	const normalized = type.toLowerCase();
	let component = "Input";

	if (SKIPPED_INPUT_TYPES.has(normalized)) {
		component = "";
	} else if (typeof INPUT_COMPONENTS[normalized] === "string") {
		component = INPUT_COMPONENTS[normalized];
	}

	return component;
}

/**
 * Drops `btn` and `button` from a class list and joins what remains.
 * @param {string} text The class string as it was written
 * @returns {string} The class string without hand-rolled button utilities
 */
function withoutButtonClasses(text: string): string {
	return splitClassNames(text)
		.filter(function keep(token: string): boolean {
			return !BUTTON_UTILITIES.has(utilityOf(token));
		})
		.join(" ");
}

/**
 * Reads a node range when the parser gave it one.
 * @param {{range?: Span}} node The node that may carry a range
 * @returns {{span?: Span}} The range, when the node has one
 */
function rangeOf(node?: {range?: Span}): {span?: Span} {
	const located: {span?: Span} = {};

	if (node && node.range) {
		located.span = node.range;
	}

	return located;
}

/**
 * Reads a name stored as a string or as a node whose `name` is a string.
 * @param {string | {name?: string}} name The attribute or directive name
 * @returns {string} The name, or an empty string when nothing was written
 */
function writtenName(name?: string | {name?: string}): string {
	let written = "";

	if (typeof name === "string") {
		written = name;
	} else if (typeof name?.name === "string") {
		written = name.name;
	}

	return written;
}

/**
 * Reads the tag name, keeping the case a component was written in.
 * @param {TaggedNode} node The element node
 * @returns {string} The tag name, or an empty string when the node is not a plain element
 */
function tagNameOf(node: unknown): string {
	const element = node as {
		type?: string;
		name?: string | {type?: string; name?: string};
		tagName?: string;
		openingElement?: {name?: {type?: string; name?: string}};
	};
	let name = "";

	if (element.type === "JSXElement") {
		const identifier = element.openingElement?.name;

		if (identifier?.type === "JSXIdentifier" && typeof identifier.name === "string") {
			name = identifier.name;
		}
	} else if (element.type === "SvelteElement") {
		const svelteName = element.name;

		if (typeof svelteName === "object" && typeof svelteName?.name === "string") {
			name = svelteName.name;
		}
	} else if (element.type === "VElement" && typeof element.name === "string") {
		name = element.name;
	} else if (element.type === "Tag" || element.type === "Element") {
		const htmlName = typeof element.name === "string" ? element.name : element.tagName;

		if (typeof htmlName === "string") {
			name = htmlName.toLowerCase();
		}
	}

	return name;
}

/**
 * Builds the name range that sits after `<` or `</` inside a wrapper token.
 * @param {Span} range The wrapper token's range
 * @param {number} prefix The length of `<` or `</`
 * @param {string} tag The tag name
 * @returns {Span} The name's range
 */
function rangeAfter(range: Span, prefix: number, tag: string): Span {
	const [from] = range;
	const start = from + prefix;

	return [start, start + tag.length];
}

/**
 * Locates the opening or closing tag name so a suggestion can replace that word alone.
 * @param {TaggedNode} node The element node
 * @param {string} tag The tag name
 * @param {"opening" | "closing"} edge Which tag name to locate
 * @returns {{span?: Span}} The name's range, when the element has that tag and the parser exposed it
 */
function nameRange(node: unknown, tag: string, edge: "opening" | "closing"): {span?: Span} {
	const element = node as {
		type?: string;
		name?: {range?: Span};
		openingElement?: {name?: {type?: string; range?: Span}};
		closingElement?: {name?: {type?: string; range?: Span}};
		openStart?: {value?: string; range?: Span};
		close?: {value?: string; range?: Span};
		startTag?: {range?: Span};
		endTag?: {range?: Span};
	};
	const closing = edge === "closing";
	const jsxName = closing ? element.closingElement?.name : element.openingElement?.name;
	const htmlEdge = closing ? element.close : element.openStart;
	const vueEdge = closing ? element.endTag : element.startTag;
	const prefix = closing ? CLOSE_PREFIX : OPEN_PREFIX;
	const marker = closing ? "</" : "<";
	let located: {span?: Span} = {};

	if (jsxName?.type === "JSXIdentifier") {
		located = rangeOf(jsxName);
	} else if (!closing && element.type === "SvelteElement") {
		located = rangeOf(element.name);
	} else if (closing && element.type === "SvelteElement" && element.endTag?.range) {
		located = {span: rangeAfter(element.endTag.range, CLOSE_PREFIX, tag)};
	} else if (htmlEdge?.range && typeof htmlEdge.value === "string" && htmlEdge.value.startsWith(`${marker}${tag}`)) {
		located = {span: rangeAfter(htmlEdge.range, prefix, tag)};
	} else if (element.type === "VElement" && vueEdge?.range) {
		located = {span: rangeAfter(vueEdge.range, prefix, tag)};
	}

	return located;
}

/**
 * Reads the attribute list, whichever parser hung it on the element.
 * @param {TaggedNode} node The element node
 * @returns {Array<JsxAttributeNode | SvelteAttributeNode | SvelteDirectiveNode | HtmlAttributeNode>} The attributes, or an empty list
 */
function attributesOf(node: unknown): unknown[] {
	const element = node as {
		openingElement?: {attributes?: unknown[]};
		startTag?: {attributes?: unknown[]};
		attributes?: unknown[];
	};
	let attributes: unknown[] = [];

	if (Array.isArray(element.openingElement?.attributes)) {
		attributes = element.openingElement.attributes;
	} else if (Array.isArray(element.startTag?.attributes)) {
		attributes = element.startTag.attributes;
	} else if (Array.isArray(element.attributes)) {
		attributes = element.attributes;
	}

	return attributes;
}

/**
 * Reads an attribute's name across JSX, Svelte, Vue and HTML.
 * @param {JsxAttributeNode | SvelteAttributeNode | SvelteDirectiveNode | HtmlAttributeNode} attribute The attribute node
 * @returns {string} The name, or an empty string when the node is a spread
 */
function attributeNameOf(attribute: unknown): string {
	const named = attribute as {
		name?: string | {name?: string};
		key?: {name?: string | {name?: string}; value?: string};
	};
	const fromName = writtenName(named.name);
	const fromKey = writtenName(named.key?.name);
	let name = fromName;

	if (name === "" && fromKey !== "") {
		name = fromKey;
	} else if (name === "" && typeof named.key?.value === "string") {
		name = named.key.value;
	}

	return name;
}

/**
 * Reads the class a Svelte `class:` directive applies.
 * @param {SvelteDirectiveNode} attribute The attribute node
 * @returns {string} The class name, or an empty string when the node is not a class directive
 */
function directiveClassOf(attribute: unknown): string {
	const directive = attribute as {type?: string; kind?: string; key?: {name?: string | {name?: string}}};
	let name = "";

	if (directive.type === "SvelteDirective" && directive.kind === "Class") {
		name = writtenName(directive.key?.name);
	}

	return name;
}

/**
 * Reads a static string node, including the literal forms each parser uses.
 * @param {{type?: string; value?: string; range?: Span}} literal The value node
 * @returns {{text?: string; range?: Span}} The text and its range, when the node is a static string
 */
function plainText(literal: {type?: string; value?: unknown; range?: Span}): {text?: string; range?: Span} {
	const read: {text?: string; range?: Span} = {};

	if (literal.type !== undefined && STATIC_TEXT_TYPES.has(literal.type) && typeof literal.value === "string" && literal.range) {
		read.text = literal.value;
		read.range = literal.range;
	}

	return read;
}

/**
 * Reads one value node as static text, following a mustache or a quote-free template through to its string.
 * @param {{type?: string; value?: string; range?: Span}} value The value node
 * @returns {{read?: StaticText}} The text and its range, when the value is static
 */
function textFromNode(value: unknown): {read?: StaticText} {
	const literal = value as {
		type?: string;
		value?: unknown;
		range?: Span;
		expression?: unknown;
		expressions?: unknown[];
		quasis?: Array<{range?: Span; value?: {cooked?: string; raw?: string}}>;
	};
	const found: {read?: StaticText} = {};

	if (literal && typeof literal === "object") {
		const plain = plainText(literal);
		const [quasi] = literal.quasis ?? [];

		if (plain.text !== undefined && plain.range) {
			found.read = {text: plain.text, range: plain.range, dynamic: false};
		} else if (literal.type === "JSXExpressionContainer" || literal.type === "SvelteMustacheTag") {
			found.read = staticText(literal.expression).read;
		} else if (literal.type === "TemplateLiteral" && literal.expressions?.length === 0 && quasi?.range) {
			found.read = {text: quasi.value?.cooked ?? quasi.value?.raw ?? "", range: quasi.range, dynamic: false};
		}
	}

	return found;
}

/**
 * Joins the static parts of a Svelte attribute value.
 * @param {Array<{type?: string; value?: string}>} parts The literals and mustaches in the value
 * @returns {StaticText} The joined text, and a range only when every part is static
 */
function joinedText(parts: unknown[]): StaticText {
	let text = "";
	let dynamic = false;
	let located: {span?: Span} = {};

	for (const part of parts) {
		const literal = staticText(part).read;

		if (literal && !literal.dynamic && literal.range) {
			text = `${text}${literal.text}`;

			if (located.span === undefined) {
				located = {span: literal.range};
			} else {
				const [from] = located.span;
				const [, end] = literal.range;

				located = {span: [from, end]};
			}
		} else {
			dynamic = true;
		}
	}

	return {text, range: dynamic ? undefined : located.span, dynamic};
}

/**
 * Reads an attribute value as the static string a suggestion can rewrite.
 * @param {{type?: string; value?: string; range?: Span} | Array<{type?: string; value?: string}>} value The attribute value
 * @returns {{read?: StaticText}} The text, its range and whether any part was dynamic
 */
function staticText(value: unknown): {read?: StaticText} {
	const found: {read?: StaticText} = {};

	if (Array.isArray(value)) {
		found.read = joinedText(value);
	} else if (value !== null && typeof value === "object") {
		found.read = textFromNode(value).read;
	}

	return found;
}

/**
 * Includes the single space or tab before a range, so removing an attribute does not leave a gap.
 * @param {string} source The file text
 * @param {Span} range The range to widen
 * @returns {Span} The range, widened by one whitespace character when one sits in front
 */
function expandLeft(source: string, range: Span): Span {
	const [from, to] = range;
	const previous = source.charAt(from - 1);
	let start = from;

	if (previous === " " || previous === "\t") {
		start -= 1;
	}

	return [start, to];
}

/**
 * Rewrites a class value, keeping the quotes the parser included in the range.
 * @param {string} source The file text
 * @param {Span} range The value range
 * @param {string} replacement The class string to write
 * @returns {string} The replacement text
 */
function quotedValue(source: string, range: Span, replacement: string): string {
	const [from] = range;
	const opener = source.charAt(from);
	let text = replacement;

	if (opener === '"' || opener === "'") {
		text = `${opener}${replacement}${opener}`;
	}

	return text;
}

/**
 * Finds the node the report should underline, which is the opening tag when the parser has one.
 * @param {TaggedNode} node The element node
 * @returns {Rule.Node} The opening tag, or the element itself
 */
function targetOf(node: unknown): Rule.Node {
	const element = node as {openingElement?: unknown; startTag?: unknown; openStart?: unknown};
	const target = element.openingElement ?? element.startTag ?? element.openStart ?? node;

	return target as Rule.Node;
}

/**
 * Records the first `btn` or `button` class, which is the one the message quotes.
 * @param {ParsedElement} element The element being read
 * @param {string} token The class token or directive name
 */
function rememberButtonClass(element: ParsedElement, token: string): void {
	if (element.buttonClass === "" && BUTTON_UTILITIES.has(utilityOf(token))) {
		element.buttonClass = token;
	}
}

/**
 * Reads one element into the facts the component choice is made from.
 * @param {TaggedNode} node The element node
 * @returns {ParsedElement} The tag, the roles, the classes and the ranges a suggestion needs
 */
function readElement(node: unknown): ParsedElement {
	const tag = tagNameOf(node);
	const opened = nameRange(node, tag, "opening");
	const closed = nameRange(node, tag, "closing");
	const element: ParsedElement = {
		tag,
		opening: opened.span,
		closing: closed.span,
		role: "",
		type: "",
		buttonClass: "",
		classes: [],
		target: targetOf(node)
	};

	for (const attribute of attributesOf(node)) {
		const directive = directiveClassOf(attribute);
		const name = attributeNameOf(attribute);
		const value = staticText((attribute as {value?: unknown}).value).read;
		const attributeRange = rangeOf(attribute as {range?: Span}).span;

		if (directive !== "") {
			rememberButtonClass(element, directive);
		} else if (name === "role" && value && !value.dynamic) {
			element.role = value.text.toLowerCase();
			element.roleRange = attributeRange;
		} else if (name === "type" && value && !value.dynamic) {
			element.type = value.text;
		} else if (CLASS_ATTRIBUTES.has(name) && value && attributeRange) {
			element.classes.push({
				attributeRange,
				valueRange: value.range,
				text: value.text,
				dynamic: value.dynamic || !value.range
			});

			for (const token of splitClassNames(value.text)) {
				rememberButtonClass(element, token);
			}
		}
	}

	return element;
}

/**
 * Chooses the Starwind component an element should have been.
 * @param {ParsedElement} element What the element wrote
 * @returns {{choice?: ComponentChoice}} The component and which stand-in attributes to remove, when the element should change
 */
function chooseComponent(element: ParsedElement): {choice?: ComponentChoice} {
	const roleComponent = ROLE_COMPONENTS[element.role];
	const nativeComponent = HTML_TAG.test(element.tag) ? NATIVE_COMPONENTS[element.tag] : undefined;
	const inputComponent = element.tag === "input" ? componentForInput(element.type) : "";
	const nativeDialog = element.role === "dialog" && element.tag === "dialog";
	let chosen: {choice?: ComponentChoice} = {};

	if (roleComponent && element.tag !== roleComponent && !nativeDialog) {
		chosen = {choice: {component: roleComponent, written: `role="${element.role}"`, removeRole: true, removeButtonClass: false}};
	} else if (inputComponent !== "") {
		const written = CHECK_INPUT_TYPES.has(element.type) ? `<input type="${element.type}">` : "<input>";
		chosen = {choice: {component: inputComponent, written, removeRole: false, removeButtonClass: false}};
	} else if (element.tag === "a" && element.buttonClass !== "") {
		chosen = {choice: {component: "Button", written: `<a class="${element.buttonClass}">`, removeRole: false, removeButtonClass: true}};
	} else if (nativeComponent) {
		chosen = {
			choice: {
				component: nativeComponent,
				written: `<${element.tag}>`,
				removeRole: false,
				removeButtonClass: nativeComponent === "Button" && element.buttonClass !== ""
			}
		};
	}

	return chosen;
}

/**
 * Adds a tag rename when the parser exposed that name.
 * @param {Edit[]} edits The edits collected so far
 * @param {string} text The replacement text
 * @param {Span} range The name range, when the parser exposed that name
 */
function pushRename(edits: Edit[], text: string, range?: Span): void {
	if (range) {
		edits.push({range, text});
	}
}

/**
 * Orders edits by where they sit in the file, which is the order eslint applies them.
 * @param {Edit[]} edits The edits to order
 * @returns {Edit[]} The same edits, in source order
 */
function orderedEdits(edits: Edit[]): Edit[] {
	edits.sort(function byStart(left: Edit, right: Edit): number {
		const [leftStart] = left.range;
		const [rightStart] = right.range;

		return leftStart - rightStart;
	});

	return edits;
}

/**
 * Renames an element's opening and closing tags and orders every edit by source position.
 * @param {string} openingText The opening replacement
 * @param {string} closingText The closing replacement
 * @param {Edit[]} edits Attribute and child renames already collected
 * @param {Span} opening The opening name range, when the parser exposed it
 * @param {Span} closing The closing name range, when the parser exposed it
 * @returns {Edit[]} The edits, in source order
 */
function editsForTag(openingText: string, closingText: string, edits: Edit[], opening?: Span, closing?: Span): Edit[] {
	pushRename(edits, openingText, opening);
	pushRename(edits, closingText, closing);

	return orderedEdits(edits);
}

/**
 * Builds the edits that turn the element into the component the rule named.
 * @param {string} source The file text
 * @param {ParsedElement} element What the element wrote
 * @param {ComponentChoice} choice The component to write, and which stand-ins to remove
 * @returns {Edit[]} The edits, in source order
 */
function componentEdits(source: string, element: ParsedElement, choice: ComponentChoice): Edit[] {
	const edits: Edit[] = [];

	if (choice.removeRole && element.roleRange) {
		edits.push({range: expandLeft(source, element.roleRange), text: ""});
	}

	if (choice.removeButtonClass) {
		for (const attribute of element.classes) {
			const remaining = withoutButtonClasses(attribute.text);

			if (!attribute.dynamic && remaining === "") {
				edits.push({range: expandLeft(source, attribute.attributeRange), text: ""});
			} else if (!attribute.dynamic && attribute.valueRange) {
				edits.push({range: attribute.valueRange, text: quotedValue(source, attribute.valueRange, remaining)});
			}
		}
	}

	return editsForTag(choice.component, choice.component, edits, element.opening, element.closing);
}

/**
 * Applies the replacements a suggestion collected.
 * @param {Rule.RuleFixer} fixer The fixer eslint hands the suggestion
 * @param {Edit[]} edits The replacements, in source order
 * @returns {Rule.Fix[]} The edits, ready to apply
 */
function applyEdits(fixer: Rule.RuleFixer, edits: Edit[]): Rule.Fix[] {
	return edits.map(function toFix(edit: Edit): Rule.Fix {
		return fixer.replaceTextRange(edit.range, edit.text);
	});
}

/**
 * Reports one element, and offers the rewrite when the rule could build one.
 * @param {Rule.RuleContext} context The rule context
 * @param {Rule.Node} node The node to underline
 * @param {string} messageId The problem message
 * @param {{messageId: string; edits: Edit[]; data?: Record<string, string>}} suggestion The rewrite to offer, when the rule could build one
 * @param {Record<string, string>} data Placeholders for the problem message and the suggestion
 */
function reportRewrite(
	context: Rule.RuleContext,
	node: Rule.Node,
	messageId: string,
	suggestion?: {messageId: string; edits: Edit[]; data?: Record<string, string>},
	data?: Record<string, string>
): void {
	if (suggestion) {
		context.report({
			node,
			messageId,
			data,
			suggest: [
				{
					messageId: suggestion.messageId,
					data: suggestion.data,
					fix: function apply(fixer): Rule.Fix[] {
						return applyEdits(fixer, suggestion.edits);
					}
				}
			]
		});
	} else {
		context.report({node, messageId, data});
	}
}

/**
 * Reads the children of a node, and the expression a mustache wraps, so a label inside either is visible.
 * @param {TaggedNode} node The AST node
 * @returns {TaggedNode[]} The child nodes
 */
function childrenOf(node: unknown): unknown[] {
	const element = node as TaggedNode & {expression?: unknown};
	let children: unknown[] = [];

	if (Array.isArray(element.children)) {
		children = element.children;
	}

	if (element.expression) {
		children = [...children, element.expression];
	}

	return children;
}

/**
 * Reads one static attribute from an element.
 * @param {TaggedNode} node The element node
 * @param {string} attributeName The attribute name
 * @returns {string} The text, or an empty string when the attribute is missing or dynamic
 */
function staticAttribute(node: unknown, attributeName: string): string {
	let text = "";

	for (const attribute of attributesOf(node)) {
		const value = staticText((attribute as {value?: unknown}).value).read;

		if (text === "" && attributeNameOf(attribute) === attributeName && value && !value.dynamic) {
			text = value.text;
		}
	}

	return text;
}

/**
 * Classifies an element as a field label, a text control, or a checkbox or radio.
 * @param {TaggedNode} node The element node
 * @param {string} tag The tag name
 * @returns {FieldPart["kind"] | ""} The kind, or an empty string when the tag is none of those
 */
function fieldPartKind(node: unknown, tag: string): FieldPart["kind"] | "" {
	const type = tag === "input" ? staticAttribute(node, "type").toLowerCase() : "";
	let kind: FieldPart["kind"] | "" = "";

	if (FIELD_LABELS.has(tag)) {
		kind = "label";
	} else if (FIELD_CHECK_CONTROLS.has(tag) || CHECK_INPUT_TYPES.has(type)) {
		kind = "check";
	} else if (FIELD_TEXT_CONTROLS.has(tag) || (tag === "input" && !SKIPPED_INPUT_TYPES.has(type))) {
		kind = "text";
	}

	return kind;
}

/**
 * Answers whether a div contains both a label and a control, and is the tight wrapper around them.
 * @param {TaggedNode} node The element node
 * @returns {boolean} True when the div is a hand-rolled field
 */
function isFieldWrapper(node: unknown): boolean {
	const parts = tagNameOf(node) === "div" ? fieldParts(node) : [];

	return (
		parts.some(function label(part: FieldPart): boolean {
			return part.kind === "label";
		}) &&
		parts.some(function control(part: FieldPart): boolean {
			return part.kind !== "label";
		})
	);
}

/**
 * Collects labels and controls inside a div, stopping at a nested div that is itself a field.
 * @param {TaggedNode} node The node whose children are walked
 * @returns {FieldPart[]} The labels and controls found
 */
function fieldParts(node: unknown): FieldPart[] {
	const parts: FieldPart[] = [];

	for (const child of childrenOf(node)) {
		const tag = tagNameOf(child);

		if (!(tag === "div" && isFieldWrapper(child))) {
			const kind = fieldPartKind(child, tag);

			if (kind !== "") {
				const opened = nameRange(child, tag, "opening");
				const closed = nameRange(child, tag, "closing");

				parts.push({
					tag,
					kind,
					opening: opened.span,
					closing: closed.span,
					name: kind === "text" ? staticAttribute(child, "name") : ""
				});
			}

			parts.push(...fieldParts(child));
		}
	}

	return parts;
}

/**
 * Answers whether an element sits inside the div that the field rule will report.
 * @param {TaggedNode} node The element node
 * @returns {boolean} True when an ancestor div houses a label and a control
 */
function insideFieldWrapper(node: unknown): boolean {
	let current = (node as TaggedNode).parent;
	let inside = false;

	while (current && typeof current === "object" && !inside) {
		if (isFieldWrapper(current)) {
			inside = true;
		} else {
			current = (current as TaggedNode).parent;
		}
	}

	return inside;
}

/**
 * Chooses Field, FieldItem or FieldSet from the labels and controls in a div.
 * @param {FieldPart[]} parts The labels and controls that were found
 * @returns {FieldShape | ""} The composition, or an empty string when the div is not a field
 */
function fieldShapeOf(parts: FieldPart[]): FieldShape | "" {
	let labels = 0;
	let texts = 0;
	let checks = 0;
	let shape: FieldShape | "" = "";

	for (const part of parts) {
		if (part.kind === "label") {
			labels += 1;
		} else if (part.kind === "text") {
			texts += 1;
		} else {
			checks += 1;
		}
	}

	if (labels > 0 && texts === 1 && checks === 0) {
		shape = "field";
	} else if (labels > 0 && texts === 0 && checks > 0) {
		shape = "item";
	} else if (labels > 0 && texts + checks > 0) {
		shape = "set";
	}

	return shape;
}

/**
 * Writes the Field opening name, copying a static control name when the div has none.
 * @param {TaggedNode} node The div
 * @param {FieldPart[]} parts The labels and controls inside it
 * @returns {string} The text that replaces the div tag
 */
function fieldOpeningText(node: unknown, parts: FieldPart[]): string {
	let copiedName = "";
	let written = "Field";

	for (const part of parts) {
		if (copiedName === "" && part.kind === "text" && FIELD_NAME.test(part.name)) {
			copiedName = part.name;
		}
	}

	if (staticAttribute(node, "name") === "" && copiedName !== "") {
		written = `Field name="${copiedName}"`;
	}

	return written;
}

/**
 * Names the Starwind part a label or text control should become.
 * @param {FieldPart} part The label or control
 * @returns {string} The component, or an empty string when the tag is already that part
 */
function fieldPartComponent(part: FieldPart): string {
	let component = "";

	if (part.kind === "label" && part.tag !== "FieldLabel") {
		component = "FieldLabel";
	} else if (part.kind === "text" && part.tag !== "FieldControl") {
		component = "FieldControl";
	}

	return component;
}

/**
 * Builds the edits that turn one label and one input into Field, FieldLabel and FieldControl.
 * @param {TaggedNode} node The div
 * @param {FieldPart[]} parts The labels and controls inside it
 * @returns {Edit[]} The edits, in source order
 */
function fieldEdits(node: unknown, parts: FieldPart[]): Edit[] {
	const edits: Edit[] = [];

	for (const part of parts) {
		const component = fieldPartComponent(part);

		if (component !== "") {
			pushRename(edits, component, part.opening);
			pushRename(edits, component, part.closing);
		}
	}

	const opened = nameRange(node, "div", "opening");
	const closed = nameRange(node, "div", "closing");

	return editsForTag(fieldOpeningText(node, parts), "Field", edits, opened.span, closed.span);
}

/**
 * Reports a div that houses a label and a control, and offers the Field composition when there is one input.
 * @param {Rule.RuleContext} context The rule context
 * @param {TaggedNode} node The element node
 */
function inspectField(context: Rule.RuleContext, node: unknown): void {
	if (!STARWIND_SOURCE.test(context.filename.replace(WINDOWS_SEPARATOR, "/")) && tagNameOf(node) === "div") {
		const parts = fieldParts(node);
		const shape = fieldShapeOf(parts);
		const target = targetOf(node);

		if (shape === "field") {
			reportRewrite(context, target, "useField", {messageId: "replaceField", edits: fieldEdits(node, parts)});
		} else if (shape === "item") {
			reportRewrite(context, target, "useFieldItem");
		} else if (shape === "set") {
			reportRewrite(context, target, "useFieldSet");
		}
	}
}

/**
 * Reports one element that should have been a Starwind component, and offers the rewrite.
 * @param {Rule.RuleContext} context The rule context
 * @param {TaggedNode} node The element node
 */
function inspectElement(context: Rule.RuleContext, node: unknown): void {
	if (!STARWIND_SOURCE.test(context.filename.replace(WINDOWS_SEPARATOR, "/"))) {
		const element = readElement(node);
		const chosen = chooseComponent(element).choice;
		const choice = FIELD_REWRITES.has(element.tag) && insideFieldWrapper(node) ? undefined : chosen;

		if (choice) {
			const edits = componentEdits(context.sourceCode.getText(), element, choice);
			const suggestion = element.opening && edits.length > 0 ? {messageId: "replaceWith", edits, data: {component: choice.component}} : undefined;

			reportRewrite(context, element.target, "useStarwind", suggestion, {component: choice.component, written: choice.written});
		}
	}
}

/**
 * Builds the visitor both Starwind rules run.
 * @param {Rule.RuleContext} context The rule context
 * @param {(ruleContext: Rule.RuleContext, node: TaggedNode) => void} inspect The check for one element
 * @returns {Rule.RuleListener} The visitor eslint runs over the program
 */
function elementVisitors(context: Rule.RuleContext, inspect: (ruleContext: Rule.RuleContext, node: unknown) => void): Rule.RuleListener {
	return {
		JSXElement: function checkJsx(node: unknown): void {
			inspect(context, node);
		},
		SvelteElement: function checkSvelte(node: unknown): void {
			inspect(context, node);
		},
		VElement: function checkVue(node: unknown): void {
			inspect(context, node);
		},
		Tag: function checkHtmlTag(node: unknown): void {
			inspect(context, node);
		},
		Element: function checkHtmlElement(node: unknown): void {
			inspect(context, node);
		}
	};
}

/** Asks for the Starwind component instead of the native control or the hand-rolled stand-in. */
const rule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		hasSuggestions: true,
		docs: {
			description: "Requires Starwind components instead of native controls, button-styled links, dialogs and alert roles"
		},
		messages: {
			useStarwind: "Use <{{component}}> instead of {{written}}.",
			replaceWith: "Replace with <{{component}}>."
		},
		schema: []
	},

	/**
	 * Reads every element and asks for the Starwind component that already does that job.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkStarwindComponents(context: Rule.RuleContext): Rule.RuleListener {
		return elementVisitors(context, inspectElement);
	}
};

/** Asks for Field instead of a div wrapped around a label and a control. */
const fieldRule: Rule.RuleModule = {
	meta: {
		type: "suggestion",
		hasSuggestions: true,
		docs: {
			description: "Requires Field around a label and an input, instead of a div"
		},
		messages: {
			useField: "Compose <Field>, <FieldLabel> and <FieldControl> instead of a <div> around a label and an input.",
			useFieldItem: "Compose <Field> and <FieldItem> around a checkbox or radio and its label, instead of a <div>.",
			useFieldSet: "Compose <FieldSet>, <FieldLegend> and <FieldGroup>, with one <Field> per control, instead of a <div> around several inputs.",
			replaceField: "Replace with <Field>, <FieldLabel> and <FieldControl>."
		},
		schema: []
	},

	/**
	 * Reads every div and asks for the Field composition the label and control already imply.
	 * @param {Rule.RuleContext} context The rule context eslint hands the rule
	 * @returns {Rule.RuleListener} The visitor eslint runs over the program
	 */
	create: function checkStarwindField(context: Rule.RuleContext): Rule.RuleListener {
		return elementVisitors(context, inspectField);
	}
};

export default rule;
export {fieldRule};
