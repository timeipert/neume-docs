// @ts-nocheck: had type errors when the type check was added (2026-12-25). Fix them and remove this line.
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { defaultSnippetAttributes, cleanSnippetAttributes } from '../utils/snippetAttributes'
import { cleanMetadataSchema, defaultMetadataSchema, forgetColumn } from '../utils/metadataSchema'
import { cleanPublication, defaultPublication } from '../utils/publication'
import { isDefaultSign, withDefaultSigns } from '../utils/signs'
import { cleanPaleoAttributes, validatePaleoKey } from '../utils/paleo'

/** Fresh default values for every persisted setting (new objects on every call). */
export const settingDefaults = () => ({
    displayMode: 'svg',
    autoFillIds: true,
    globalDisplayIds: {},
    snippetSize: 60,
    snippetPadding: 0.3,
    snippetUniformScale: true,
    snippetReferenceSpan: 2.4,
    snippetContextStyle: 'dim',
    backupLabel: 'My Backup',
    sourceAlignments: {},
    customSigns: withDefaultSigns([]),
    codeVariants: {},
    discriminateSigns: true,
    sourceMetaFields: [],
    sourceMeta: {},
    metadataSchema: defaultMetadataSchema(),
    publication: defaultPublication(),
    snippetVariants: [],
    paleoAttributes: [],
    snippetAttributes: defaultSnippetAttributes(),
    frequencyBasis: 'corpus'
})

/**
 * The settings, grouped by what a person would call them. The workspace page
 * clears and counts them by group, and the pattern library / metadata table own
 * the groups that are edited there.
 */
export const SETTING_GROUPS = {
    // Display and table options: edited on the Settings page.
    preferences: ['displayMode', 'autoFillIds', 'snippetSize', 'snippetPadding', 'snippetUniformScale', 'snippetReferenceSpan', 'snippetContextStyle', 'frequencyBasis', 'snippetAttributes', 'backupLabel'],
    // Signs, code variants, preferred IDs, snippet variants: edited in the pattern library.
    library: ['globalDisplayIds', 'customSigns', 'codeVariants', 'discriminateSigns', 'snippetVariants', 'paleoAttributes'],
    // Hand-made folio pins and offsets: edited next to the page images.
    alignments: ['sourceAlignments'],
    // The user's own metadata columns and their values, and how the columns are arranged and checked:
    // edited in the manuscripts table and in Settings.
    metadata: ['sourceMetaFields', 'sourceMeta', 'metadataSchema', 'publication']
}

/** The settings that travel in backups and configuration files (everything but the backup label). */
export const SHARED_SETTING_KEYS = [
    ...SETTING_GROUPS.preferences.filter(k => k !== 'backupLabel'),
    ...SETTING_GROUPS.library,
    ...SETTING_GROUPS.alignments,
    ...SETTING_GROUPS.metadata
]

const KINDS = {
    displayMode: ['svg', 'arrow', 'text'],
    frequencyBasis: ['corpus', 'snapshot'],
    snippetContextStyle: ['plain', 'dim', 'blur'],
    globalDisplayIds: 'object', sourceAlignments: 'object', codeVariants: 'object', sourceMeta: 'object', snippetAttributes: 'object', metadataSchema: 'object', publication: 'object',
    customSigns: 'array', sourceMetaFields: 'array', snippetVariants: 'array', paleoAttributes: 'array',
    autoFillIds: 'boolean', discriminateSigns: 'boolean', snippetUniformScale: 'boolean',
    snippetSize: 'number', snippetPadding: 'number', snippetReferenceSpan: 'number',
    backupLabel: 'string'
}

/** Settings whose value is cleaned when it is taken from a file or storage. */
const CLEANERS = { snippetAttributes: cleanSnippetAttributes, metadataSchema: cleanMetadataSchema, publication: cleanPublication, customSigns: withDefaultSigns, paleoAttributes: cleanPaleoAttributes }

/** Whether a value read from a file or storage is usable for a setting. */
function acceptable(key, value) {
    const kind = KINDS[key]
    if (value === undefined || value === null) return false
    if (Array.isArray(kind)) return kind.includes(value)
    if (kind === 'array') return Array.isArray(value)
    if (kind === 'object') return typeof value === 'object' && !Array.isArray(value)
    if (kind === 'number') return typeof value === 'number' && value > 0
    if (kind === 'string') return typeof value === 'string' && value !== ''
    return typeof value === kind
}

export const useSettingsStore = defineStore('settings', () => {
    // State
    const displayMode = ref('svg') // 'svg', 'arrow', 'text'
    const autoFillIds = ref(true)
    const globalDisplayIds = ref({}) // { pattern: "customId" }
    const snippetSize = ref(60)
    const snippetPadding = ref(0.3)
    // How a single sign/pattern is cropped wherever it is shown as its own picture (table
    // cells, the pattern tree, galleries): held to one steady zoom level (snippetReferenceSpan,
    // the height of that level in % of the page) instead of scaling each crop to fill its
    // frame, so a small sign is shown with more of the page around it rather than magnified
    // to look as big as a large one. Off reverts to the old behaviour: scaled to fit.
    const snippetUniformScale = ref(true)
    const snippetReferenceSpan = ref(2.4)
    // How the context added around a sign by snippetUniformScale is drawn: 'plain' (no
    // treatment), 'dim' (a wash the colour of the page background, so it darkens in a dark
    // theme and lightens in a light one), or 'blur'. Has no visible effect when a sign already
    // fills its frame, or when snippetUniformScale is off.
    const snippetContextStyle = ref('dim')
    const backupLabel = ref("My Backup")
    const sourceAlignments = ref({}) // { [source]: { iiifType: 'paginated'|'foliated', dataType: 'paginated'|'foliated', offset: 0 } }
    // Code-changing variants (project-wide):
    // customSigns: the reusable sign vocabulary. Each: { key, label, abbrev, description, glyph, glyphSvg }.
    // The virga is always in it (see utils/signs: DEFAULT_SIGNS), so a code variant can be made at once.
    const customSigns = ref(withDefaultSigns([]))
    // codeVariants: per-base-pattern list of derived variant codes.
    // { [baseCode]: [ { id, code, label, description } ] }
    const codeVariants = ref({})
    // When true, overviews/IDs treat a code variant as distinct; when false they
    // are merged back into their base pattern ("all in one").
    const discriminateSigns = ref(true)
    // Source metadata: a project-defined set of free-text attributes (e.g. "Century",
    // "Region", "Notation type") plus per-source values, used for filtering in the
    // public views.
    // sourceMetaFields: [{ key, label, description }]
    const sourceMetaFields = ref([])
    // sourceMeta: { [source]: { [fieldKey]: "value" } }
    const sourceMeta = ref({})
    // How the columns of the manuscripts table are arranged in categories and what each may hold (see utils/metadataSchema).
    const metadataSchema = ref(defaultMetadataSchema())
    // What is said about the documentation when it is published: title, authors, licence, the columns shown (see utils/publication).
    const publication = ref(defaultPublication())
    // What orders the columns of the neume tables, after the number of notes: 'corpus' = how often
    // each pattern occurs in the corpus that is loaded (the built-in CM snapshot only settles
    // what that cannot — the default), 'snapshot' = the snapshot alone, whatever is loaded.
    const frequencyBasis = ref('corpus')
    // Snippet variants: the classifier letters offered when annotating a snippet
    // (same code, different graphical realisation). Empty = the built-in a–g.
    // Each: { key, label }
    const snippetVariants = ref([])
    // Paleographic attributes: what a snippet says about how a sign is written, set when it is made and
    // written in braces after the code (`*Vdu{r}`). Defined here, so the same thing is always spelled the same
    // way (see utils/paleo). Each: { key, label, description }
    const paleoAttributes = ref([])
    // What a snippet says about itself: { line: [definition], sign: [definition] } (see utils/snippetAttributes).
    // A line snippet has a folio and a line, a sign snippet a syllable; both can be extended.
    const snippetAttributes = ref(defaultSnippetAttributes())

    // --- Whole-store operations (backups, restore points, "reset") ---
    const fields = {
        displayMode, autoFillIds, globalDisplayIds, snippetSize, snippetPadding,
        snippetUniformScale, snippetReferenceSpan, snippetContextStyle, backupLabel,
        sourceAlignments, customSigns, codeVariants, discriminateSigns, sourceMetaFields,
        sourceMeta, metadataSchema, publication, snippetVariants, paleoAttributes, snippetAttributes, frequencyBasis
    }

    /** A plain, detached copy of the given settings (all of them by default). */
    function snapshot(keys = Object.keys(fields)) {
        const out = {}
        for (const key of keys) out[key] = JSON.parse(JSON.stringify(fields[key].value))
        return out
    }

    /**
     * Take settings from a file or snapshot. Values that are the wrong kind are
     * ignored, so an old or hand-edited file cannot break the app. With `replace`,
     * a setting the data does not mention goes back to its default.
     */
    function apply(data, { replace = false, keys = Object.keys(fields) } = {}) {
        const defaults = settingDefaults()
        for (const key of keys) {
            const value = data ? data[key] : undefined
            if (acceptable(key, value)) fields[key].value = CLEANERS[key] ? CLEANERS[key](value) : value
            else if (replace) fields[key].value = defaults[key]
        }
    }

    /** Put settings back to their defaults (all of them, or only the given keys). */
    function reset(keys = Object.keys(fields)) {
        const defaults = settingDefaults()
        for (const key of keys) fields[key].value = defaults[key]
    }

    /** How many settings of a group differ from their defaults. */
    function changedCount(keys) {
        const defaults = settingDefaults()
        return keys.filter(k => JSON.stringify(fields[k].value) !== JSON.stringify(defaults[k])).length
    }

    // Load from LocalStorage
    const loadFromStorage = () => {
        const stored = localStorage.getItem('globalSettings')
        if (!stored) return
        try {
            apply(JSON.parse(stored))
        } catch (e) {
            console.error("Error loading settings", e)
        }
    }

    loadFromStorage()

    // Persist to LocalStorage
    watch(Object.values(fields), () => {
        const plain = {}
        for (const [key, field] of Object.entries(fields)) plain[key] = field.value
        localStorage.setItem('globalSettings', JSON.stringify(plain))
    }, { deep: true })

    // Actions
    function setGlobalId(pattern, id) {
        // Force reactivity update
        globalDisplayIds.value = { ...globalDisplayIds.value, [pattern]: id }
    }

    function removeGlobalId(pattern) {
        const next = { ...globalDisplayIds.value }
        delete next[pattern]
        globalDisplayIds.value = next
    }

    function getGlobalId(pattern) {
        return globalDisplayIds.value[pattern] || ''
    }




    // --- Custom signs (code-variant vocabulary) ---
    function addCustomSign(sign) {
        // A sign of the same key is replaced, never doubled.
        customSigns.value = [...customSigns.value.filter(s => s.key !== sign.key), sign]
    }
    function updateCustomSign(key, patch) {
        customSigns.value = customSigns.value.map(s => s.key === key ? { ...s, ...patch } : s)
    }
    function removeCustomSign(key) {
        if (isDefaultSign({ key })) return
        customSigns.value = customSigns.value.filter(s => s.key !== key)
    }

    // --- Code variants (per base pattern) ---
    function getCodeVariants(base) {
        return codeVariants.value[base] || []
    }
    function addCodeVariant(base, variant) {
        const list = codeVariants.value[base] || []
        codeVariants.value = { ...codeVariants.value, [base]: [...list, variant] }
    }
    function updateCodeVariant(base, id, patch) {
        const list = (codeVariants.value[base] || []).map(v => v.id === id ? { ...v, ...patch } : v)
        codeVariants.value = { ...codeVariants.value, [base]: list }
    }
    function removeCodeVariant(base, id) {
        const list = (codeVariants.value[base] || []).filter(v => v.id !== id)
        const next = { ...codeVariants.value }
        if (list.length) next[base] = list
        else delete next[base]
        codeVariants.value = next
    }

    // --- Source metadata ---
    function slugifyFieldKey(label) {
        return String(label).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
    }

    function addSourceMetaField(label, description = '', type = 'text') {
        const clean = String(label).trim()
        if (!clean) return null
        const key = slugifyFieldKey(clean)
        if (!key || sourceMetaFields.value.some(f => f.key === key)) return null
        const field = { key, label: clean, description: String(description).trim(), type: type || 'text' }
        sourceMetaFields.value = [...sourceMetaFields.value, field]
        return field
    }

    function updateSourceMetaField(key, patch) {
        sourceMetaFields.value = sourceMetaFields.value.map(f => f.key === key ? { ...f, ...patch } : f)
    }

    function removeSourceMetaField(key) {
        sourceMetaFields.value = sourceMetaFields.value.filter(f => f.key !== key)
        // Drop the now-orphaned values so they don't linger in exports.
        const next = {}
        for (const [src, vals] of Object.entries(sourceMeta.value)) {
            const { [key]: _drop, ...rest } = vals
            if (Object.keys(rest).length) next[src] = rest
        }
        sourceMeta.value = next
        metadataSchema.value = forgetColumn(metadataSchema.value, `proj:${key}`)
    }

    function setSourceMetaValue(source, key, value) {
        const cur = sourceMeta.value[source] || {}
        const val = String(value ?? '')
        const nextForSource = { ...cur }
        if (val.trim()) nextForSource[key] = val
        else delete nextForSource[key]

        const next = { ...sourceMeta.value }
        if (Object.keys(nextForSource).length) next[source] = nextForSource
        else delete next[source]
        sourceMeta.value = next
    }

    function getSourceMeta(source) {
        return sourceMeta.value[source] || {}
    }

    function getSourceMetaValue(source, key) {
        return (sourceMeta.value[source] || {})[key] || ''
    }

    /** Distinct non-empty values recorded for a field, for filter dropdowns. */
    function sourceMetaValuesFor(key) {
        const set = new Set()
        for (const vals of Object.values(sourceMeta.value)) {
            const v = (vals || {})[key]
            if (v && String(v).trim()) set.add(String(v).trim())
        }
        return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    }

    /** Replace what is said about the published documentation (see utils/publication). */
    function setPublication(next) {
        const clean = cleanPublication(next)
        // Saying what is already said is not a change: it would only set off whatever watches it.
        if (JSON.stringify(clean) === JSON.stringify(publication.value)) return
        publication.value = clean
    }

    /** Replace how the manuscripts table is arranged and checked (see utils/metadataSchema). */
    function setMetadataSchema(next) {
        metadataSchema.value = cleanMetadataSchema(next)
    }

    // --- Snippet variants (classifier letters) ---
    const DEFAULT_SNIPPET_VARIANTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g']

    /**
     * The variant buttons to offer when annotating, always led by the base entry.
     * Falls back to the built-in letters so existing workspaces keep the choices
     * their annotations already use.
     *
     * `currentKey` is the value already stored on the annotation being edited. A
     * key that is no longer configured is appended and flagged `legacy`, so an
     * older classification stays visible and cannot be lost by accident.
     */
    function getSnippetVariants(currentKey = '') {
        const base = { key: '', label: 'Basis' }
        const configured = snippetVariants.value.filter(v => v && v.key)

        const list = configured.length === 0
            ? DEFAULT_SNIPPET_VARIANTS.map(k => ({ key: k, label: k }))
            : configured.map(v => ({ key: String(v.key), label: v.label || String(v.key) }))

        const key = currentKey ? String(currentKey) : ''
        if (key && !list.some(v => v.key === key)) {
            list.push({ key, label: key, legacy: true })
        }
        return [base, ...list]
    }

    /** The keys of the paleographic attributes, in the order they are offered. */
    function paleoKeys() {
        return paleoAttributes.value.map(a => a.key)
    }

    /** Add an attribute; returns an error to show, or '' when it was added. */
    function addPaleoAttribute(key, label = '', description = '') {
        const k = String(key ?? '').trim()
        const error = validatePaleoKey(k, paleoKeys())
        if (error) return error
        paleoAttributes.value = [...paleoAttributes.value, { key: k, label: String(label).trim() || k, description: String(description).trim() }]
        return ''
    }

    function updatePaleoAttribute(key, patch) {
        paleoAttributes.value = paleoAttributes.value.map(a => (a.key === key
            ? { ...a, label: patch.label !== undefined ? String(patch.label).trim() || a.key : a.label, description: patch.description !== undefined ? String(patch.description).trim() : a.description }
            : a))
    }

    function removePaleoAttribute(key) {
        paleoAttributes.value = paleoAttributes.value.filter(a => a.key !== key)
    }

    function movePaleoAttribute(key, delta) {
        const list = [...paleoAttributes.value]
        const i = list.findIndex(a => a.key === key)
        const j = i + delta
        if (i < 0 || j < 0 || j >= list.length) return
        ;[list[i], list[j]] = [list[j], list[i]]
        paleoAttributes.value = list
    }

    function hasSnippetVariantConfig() {
        return snippetVariants.value.some(v => v && v.key)
    }

    function setSnippetVariants(list) {
        snippetVariants.value = (list || [])
            .filter(v => v && v.key)
            .map(v => ({ key: String(v.key).trim(), label: (v.label || '').trim() || String(v.key).trim() }))
    }

    /** The attribute definitions of one level ('line' or 'sign'), always usable. */
    function getSnippetAttributes(level) {
        return cleanSnippetAttributes(snippetAttributes.value)[level] || []
    }

    function setSnippetAttributes(level, list) {
        snippetAttributes.value = cleanSnippetAttributes({ ...cleanSnippetAttributes(snippetAttributes.value), [level]: list })
    }

    function resetSnippetAttributes() {
        snippetAttributes.value = defaultSnippetAttributes()
    }

    function setSourceAlignment(source, config) {
        sourceAlignments.value = { ...sourceAlignments.value, [source]: config }
    }

    function removeSourceAlignment(source) {
        const next = { ...sourceAlignments.value }
        delete next[source]
        sourceAlignments.value = next
    }

    function alignmentFor(source) {
        return sourceAlignments.value[source] || null
    }

    function mergeAlignment(source, patch) {
        const current = sourceAlignments.value[source] || {}
        sourceAlignments.value = { ...sourceAlignments.value, [source]: { ...current, ...patch } }
    }

    /**
     * A manual pin fixes one canvas to one data folio, keyed by the canvas's
     * position in the manifest. The alignment engine treats every pin both as
     * that canvas's resolved folio AND as a resync point for the running count
     * it applies to every page after it — so fixing one drifted page fixes
     * every page that follows, not just that one.
     *
     * An empty-string folio pins the canvas to "not a page", for the rare
     * stray scan (a color chart, a ruler) that carries a digit but should be
     * skipped like a structural divider rather than counted.
     */
    function setAlignmentPin(source, canvasIndex, dataFolio) {
        const current = sourceAlignments.value[source] || {}
        const pins = { ...(current.pins || {}) }
        if (dataFolio || dataFolio === '') pins[canvasIndex] = dataFolio
        else delete pins[canvasIndex]
        mergeAlignment(source, { pins })
    }

    function removeAlignmentPin(source, canvasIndex) {
        const current = sourceAlignments.value[source] || {}
        const pins = { ...(current.pins || {}) }
        delete pins[canvasIndex]
        mergeAlignment(source, { pins })
    }

    return {
        snapshot,
        apply,
        reset,
        changedCount,
        displayMode,
        autoFillIds,
        globalDisplayIds,
        snippetSize,
        snippetPadding,
        snippetUniformScale,
        snippetReferenceSpan,
        snippetContextStyle,
        backupLabel,
        sourceAlignments,
        customSigns,
        codeVariants,
        discriminateSigns,
        sourceMetaFields,
        sourceMeta,
        metadataSchema,
        setMetadataSchema,
        publication,
        setPublication,
        snippetVariants,
        paleoAttributes,
        paleoKeys,
        addPaleoAttribute,
        updatePaleoAttribute,
        removePaleoAttribute,
        movePaleoAttribute,
        frequencyBasis,
        snippetAttributes,
        getSnippetAttributes,
        setSnippetAttributes,
        resetSnippetAttributes,
        getSnippetVariants,
        hasSnippetVariantConfig,
        setSnippetVariants,
        addSourceMetaField,
        updateSourceMetaField,
        removeSourceMetaField,
        setSourceMetaValue,
        getSourceMeta,
        getSourceMetaValue,
        sourceMetaValuesFor,
        addCustomSign,
        updateCustomSign,
        removeCustomSign,
        getCodeVariants,
        addCodeVariant,
        updateCodeVariant,
        removeCodeVariant,
        setGlobalId,
        removeGlobalId,
        getGlobalId,
        setSourceAlignment,
        removeSourceAlignment,
        alignmentFor,
        setAlignmentPin,
        removeAlignmentPin
    }
})
