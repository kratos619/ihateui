import { booleanAttribute, Component, EventEmitter, Input, Output } from '@angular/core';
import { defineGoo } from '@ihateui/core';
import type { GooLook, GooReadDetail, GooType } from '@ihateui/core';

/** Typed `<ihui-goo>` for Angular templates: add `Goo` to `imports`. Use `[(open)]` and `[(selected)]`. */
@Component({
  selector: 'ihui-goo',
  standalone: true,
  template: '<ng-content></ng-content>',
  host: {
    '[attr.type]': 'type',
    '[attr.look]': 'look',
    '[attr.open]': 'open ? "" : null',
    '[attr.selected]': 'selected == null ? null : selected',
    '[attr.state]': 'state',
    '[attr.gradient]': 'gradient ? "" : null',
    '[attr.gloss]': 'gloss == null ? null : gloss',
    '[attr.goo]': 'goo',
    '[attr.speed]': 'speed',
    '(ihui-goo-toggle)': 'openChange.emit($event.detail.open)',
    '(ihui-goo-change)': 'selectedChange.emit($event.detail.index)',
    '(ihui-goo-read)': 'read.emit($event)',
  },
})
export class Goo {
  /** `split` (a button that splits into actions, default), `grow` (a pill that pours into a card) or `slide` (tabs). */
  @Input() type: GooType | undefined;
  /** split: `arc` (default), `corner`, `right`, `left`, `up`, `down`; grow: `center`, `left`; slide: `pill`, `bar`, `dot`. */
  @Input() look: GooLook | undefined;
  /** Split and grow: open. */
  @Input({ transform: booleanAttribute }) open = false;
  /** Slide: the chosen tab, by index. */
  @Input() selected: number | undefined;
  /** Grow: `working` while your app waits. */
  @Input() state: 'working' | undefined;
  /** Fill with a gradient set in space: `--ihui-goo-from`, `-via`, `-to`. */
  @Input({ transform: booleanAttribute }) gradient = false;
  /** A top light and a soft shadow. On by default, except for `bar`. */
  @Input() gloss: boolean | undefined;
  /** 0.4 to 2: how far pieces reach for each other. Default 1. */
  @Input() goo: number | string | undefined;
  /** 0.25 to 3. Default 1. */
  @Input() speed: number | string | undefined;
  /** The user opened or closed it. */
  @Output() openChange = new EventEmitter<boolean>();
  /** The user picked a tab. */
  @Output() selectedChange = new EventEmitter<number>();
  /** A badge was swallowed: its attribute is gone. */
  @Output() read = new EventEmitter<CustomEvent<GooReadDetail>>();

  constructor() {
    defineGoo(); // does nothing on a server
  }
}
