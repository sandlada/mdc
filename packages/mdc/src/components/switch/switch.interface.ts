import type { LitElement } from 'lit'
import type { IMixinDisabledCursorAttributes, IMixinSoftDisabledAttributes } from '../../utils/behaviors'
import type { IMixinRippleOptions } from '../ripple/ripple-options.mixin'
import type { IMixinFocusRingOption } from '../focus-ring/focus-ring-options.mixin'
import type { FormAssociated } from '../../utils/form'

export interface ISwitch extends LitElement, FormAssociated, IMixinRippleOptions, IMixinFocusRingOption, IMixinSoftDisabledAttributes, IMixinDisabledCursorAttributes {
    selected: boolean
    required: boolean
    value: string
    hideSelectedIcon: boolean
    showUnselectedIcon: boolean
}
