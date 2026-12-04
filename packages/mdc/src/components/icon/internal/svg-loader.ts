/**
 * @license
 * Copyright 2026 Kai-Orion & Sandlada
 * SPDX-License-Identifier: MIT
 */

const SvgNamespace = 'http://www.w3.org/2000/svg'

const SvgPromiseCache = new Map<string, Promise<SVGElement>>()

const UnsafeSvgElements = new Set([
    'script',
    'foreignobject',
    'iframe',
    'object',
    'embed',
    'applet',
    'base',
    'meta',
    'link',
    'portal',
])

const UrlBearingAttributes = new Set([
    'href',
    'xlink:href',
    'src',
    'action',
    'formaction',
    'data',
    'poster',
])

const AnimationElements = new Set([
    'animate',
    'animatetransform',
    'animatemotion',
    'set',
])

const AnimationTargetValueAttributes = new Set([
    'to',
    'from',
    'by',
    'values',
])

/**
 * Returns `true` when a URL string uses a dangerous scriptable or HTML scheme,
 * accounting for ASCII whitespace and control character obfuscation.
 */
export function isUnsafeUrl(value: string): boolean {
    const normalized = value.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase()
    return (
        normalized.startsWith('javascript:') ||
        normalized.startsWith('vbscript:') ||
        normalized.startsWith('data:text/html') ||
        normalized.startsWith('data:application/xhtml+xml') ||
        normalized.startsWith('data:text/javascript') ||
        normalized.startsWith('data:application/javascript')
    )
}

function hasUnsafeCss(cssText: string): boolean {
    const normalized = cssText
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/[\u0000-\u0020\u007f]+/g, '')
        .toLowerCase()

    return (
        normalized.includes('javascript:') ||
        normalized.includes('vbscript:') ||
        normalized.includes('expression(') ||
        normalized.includes('-moz-binding')
    )
}

function shouldStripAttribute(element: Element, attr: Attr): boolean {
    const attrName = attr.name.toLowerCase()
    const localAttrName = attr.localName?.toLowerCase() ?? attrName

    if (attrName.startsWith('on') || localAttrName.startsWith('on')) {
        return true
    }

    if (UrlBearingAttributes.has(attrName) || localAttrName === 'href' || localAttrName === 'src') {
        return isUnsafeUrl(attr.value)
    }

    if (attrName === 'style' && hasUnsafeCss(attr.value)) {
        return true
    }

    const tagName = element.localName.toLowerCase()
    if (AnimationElements.has(tagName) && AnimationTargetValueAttributes.has(localAttrName)) {
        const targetAttr = element.getAttribute('attributeName')?.trim().toLowerCase() ?? ''
        if (targetAttr.startsWith('on') || UrlBearingAttributes.has(targetAttr)) {
            if (isUnsafeUrl(attr.value) || targetAttr.startsWith('on')) {
                return true
            }
        }
    }

    return false
}

function sanitizeElementInPlace(element: Element): void {
    for (const attr of Array.from(element.attributes)) {
        if (shouldStripAttribute(element, attr)) {
            element.removeAttributeNode(attr)
        }
    }

    for (const child of Array.from(element.children)) {
        const tag = child.localName.toLowerCase()
        if (UnsafeSvgElements.has(tag)) {
            child.remove()
            continue
        }
        if (tag === 'style' && hasUnsafeCss(child.textContent ?? '')) {
            child.remove()
            continue
        }
        sanitizeElementInPlace(child)
    }
}

function cloneIntoSvgNamespace(node: Node, doc: Document): Node {
    if (node.nodeType === 1) {
        const source = node as Element
        const clone = doc.createElementNS(SvgNamespace, source.localName)
        for (const attr of Array.from(source.attributes)) {
            if (attr.namespaceURI) {
                clone.setAttributeNS(attr.namespaceURI, attr.name, attr.value)
            } else {
                clone.setAttribute(attr.name, attr.value)
            }
        }
        for (const child of Array.from(source.childNodes)) {
            clone.appendChild(cloneIntoSvgNamespace(child, doc))
        }
        return clone
    }
    return doc.importNode(node, true)
}

function synthesizeViewBoxIfMissing(svg: SVGElement): void {
    if (svg.hasAttribute('viewBox')) {
        return
    }
    const rawWidth = svg.getAttribute('width')?.trim()
    const rawHeight = svg.getAttribute('height')?.trim()
    if (!rawWidth || !rawHeight) {
        return
    }
    const dimensionPattern = /^(\d+(?:\.\d+)?)(?:px)?$/i
    const widthMatch = dimensionPattern.exec(rawWidth)
    const heightMatch = dimensionPattern.exec(rawHeight)
    if (!widthMatch || !heightMatch) {
        return
    }
    const width = Number(widthMatch[1])
    const height = Number(heightMatch[1])
    if (width > 0 && height > 0) {
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    }
}

/**
 * Parses an SVG string with `DOMParser('image/svg+xml')`, validates it is a
 * well-formed `<svg>` document, and strips unsafe elements and attributes.
 */
export function parseAndSanitizeSvg(svgText: string, doc: Document = document): SVGElement {
    if (typeof svgText !== 'string' || svgText.trim().length === 0) {
        throw new Error('[mdc-icon] Empty SVG content.')
    }

    const parser = new DOMParser()
    const parsedDoc = parser.parseFromString(svgText, 'image/svg+xml')
    const root = parsedDoc.documentElement

    if (
        !root ||
        root.localName.toLowerCase() === 'parsererror' ||
        parsedDoc.querySelector('parsererror') !== null ||
        root.localName.toLowerCase() !== 'svg'
    ) {
        throw new Error('[mdc-icon] Invalid SVG document.')
    }

    sanitizeElementInPlace(root)

    const imported = root.namespaceURI === SvgNamespace
        ? (doc.importNode(root, true) as unknown as SVGElement)
        : (cloneIntoSvgNamespace(root, doc) as unknown as SVGElement)

    synthesizeViewBoxIfMissing(imported)
    return imported
}

function decodeSvgDataUrl(dataUrl: string): string {
    const commaIndex = dataUrl.indexOf(',')
    if (commaIndex === -1) {
        throw new Error('[mdc-icon] Invalid SVG data URL.')
    }

    const header = dataUrl.slice(0, commaIndex).toLowerCase()
    const payload = dataUrl.slice(commaIndex + 1)

    if (header.includes(';base64')) {
        const binary = atob(payload)
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i)
        }
        return new TextDecoder().decode(bytes)
    }

    try {
        return decodeURIComponent(payload)
    } catch {
        return payload
    }
}

async function fetchSvgText(url: string): Promise<string> {
    if (url.startsWith('data:image/svg+xml')) {
        return decodeSvgDataUrl(url)
    }

    const response = await fetch(url)
    if (!response.ok) {
        throw new Error(`[mdc-icon] Failed to fetch SVG (${response.status} ${response.statusText}) from "${url}".`)
    }
    return response.text()
}

/**
 * Fetches, parses, and sanitizes an SVG from `url`, deduplicating concurrent and
 * repeated requests for the same URL via an in-memory promise cache.
 * Failed fetches are evicted from the cache so retries can recover.
 */
export function loadSanitizedSvg(url: string): Promise<SVGElement> {
    if (typeof url !== 'string' || url.trim().length === 0) {
        return Promise.reject(new Error('[mdc-icon] SVG URL must be a non-empty string.'))
    }
    if (isUnsafeUrl(url)) {
        return Promise.reject(new Error('[mdc-icon] Refused to load SVG from unsafe URL scheme.'))
    }

    const existing = SvgPromiseCache.get(url)
    if (existing) {
        return existing
    }

    const pending = fetchSvgText(url)
        .then((svgText) => parseAndSanitizeSvg(svgText))
        .catch((error) => {
            if (SvgPromiseCache.get(url) === pending) {
                SvgPromiseCache.delete(url)
            }
            throw error
        })

    SvgPromiseCache.set(url, pending)
    return pending
}

/**
 * Clones a cached sanitized `<svg>` element for safe per-instance mutation and rendering.
 */
export function cloneSvgElement(svg: SVGElement, doc: Document = document): SVGElement {
    return doc.importNode(svg, true) as SVGElement
}

/**
 * Clears the in-memory SVG fetch/parse cache.
 */
export function clearIconCache(): void {
    SvgPromiseCache.clear()
}
