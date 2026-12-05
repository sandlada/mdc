# Navigation Suite (`<mdc-navigation-suite>`)

Adaptive Material Design 3 navigation suite aligned with AndroidX `NavigationSuiteScaffold`.

One declarative `items` list is projected into the navigation chrome recommended by `WindowSizeClass`:

- Compact width or compact height → bottom `<mdc-navigation-bar>`
- Medium width → `<mdc-navigation-rail>`
- Large / extra-large width → permanent `<mdc-navigation-drawer>`

The active destination is synchronized through the global `NavigationStateStore`, so switching chrome types preserves selection and focus by value.

## Features

- Declarative `items` array with value, label/icon, badge, link, and disabled state
- `navigation-scope` synchronization across every rendered container
- `navigation-type="auto"` adaptive switching, or forced `navigation-bar`, `navigation-rail`, `navigation-drawer`, `none`
- `breakpoint-source="viewport"` (default) or `"container"` for element-level adaptive layouts
- `rail-variant` and `drawer-variant` passthrough for non-default nested chrome
- `active-value` and `setActive(value)` public selection API
- `navigation-suite-type-change` event with previous and next navigation type
- Shadow parts for the active container and every generated navigation tab

## Usage

```html
<mdc-navigation-suite
    id="suite"
    navigation-scope="main"
    active-value="/home"
    aria-label="Primary navigation"
></mdc-navigation-suite>

<script type="module">
    const suite = document.querySelector('#suite')
    suite.items = [
        { value: '/home', label: 'Home', icon: 'home' },
        { value: '/search', label: 'Search', icon: 'search', badge: '3' },
        { value: '/settings', label: 'Settings', icon: 'settings' },
    ]
</script>
```

Force a specific chrome:

```html
<mdc-navigation-suite navigation-type="navigation-rail"></mdc-navigation-suite>
```

## API

| Property | Default | Description |
| --- | --- | --- |
| `items` | `[]` | Declarative destinations. Values must be unique and each item needs `label` or `aria-label`. |
| `navigation-scope` | `'global'` | Shared navigation state scope. |
| `active-value` | `''` | Current destination value; empty means no active destination. |
| `navigation-type` | `'auto'` | Adaptive or forced navigation chrome. |
| `effective-navigation-type` | `'navigation-bar'` | Reflected resolved navigation type. |
| `adaptive-info` | `null` | Optional controlled `IWindowAdaptiveInfo` override. |
| `breakpoint-source` | `'viewport'` | Measure WindowSizeClass from the viewport or suite container. |
| `rail-variant` | `'collapsed'` | Rail visual state. |
| `drawer-variant` | `'permanent'` | Drawer visual state. |
| `headline` | `''` | Drawer headline. |
| `quick` | `false` | Skips nested open/close animations. |

## Events

- `change` / `input`: redispatched from the active navigation container
- `navigation-suite-type-change`: `{ navigationType, previousNavigationType }`
