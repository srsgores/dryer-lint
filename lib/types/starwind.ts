/** The shapes the Starwind rules share while they rewrite markup. */
import type {Rule} from "eslint";

/** A source range eslint can replace: the start offset, then the offset after the last character. */
export type Span = [number, number];

/** One replacement a suggestion applies. */
export interface Edit {
	range: Span;
	text: string;
}

/** A class attribute a suggestion can rewrite when every token is static. */
export interface ClassAttribute {
	attributeRange: Span;
	valueRange?: Span;
	text: string;
	dynamic: boolean;
}

/** The tag, roles, classes and ranges read off one element. */
export interface ParsedElement {
	tag: string;
	opening?: Span;
	closing?: Span;
	role: string;
	roleRange?: Span;
	type: string;
	buttonClass: string;
	classes: ClassAttribute[];
	target: Rule.Node;
}

/** The Starwind component an element should have been, and which stand-in attributes to remove. */
export interface ComponentChoice {
	component: string;
	written: string;
	removeRole: boolean;
	removeButtonClass: boolean;
}

/** A label or control inside a div, with the tag a suggestion can rename. */
export interface FieldPart {
	tag: string;
	kind: "label" | "text" | "check";
	opening?: Span;
	closing?: Span;
	name: string;
}

/** Field for one text control, FieldItem for a checkbox or radio, FieldSet for several controls. */
export type FieldShape = "field" | "item" | "set";

/** Static text read from an attribute value, and whether any part of that value was dynamic. */
export interface StaticText {
	text: string;
	range?: Span;
	dynamic: boolean;
}
