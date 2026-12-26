import type { editor } from 'monaco-editor'

import { GetSnippetsCommand } from '@remnawave/backend-contract'
import consola from 'consola/browser'
import dayjs from 'dayjs'
import { RefObject } from 'react'

const PROTECTED_ROOT_KEYS = new Set(['api', 'inbounds', 'metrics', 'snippets', 'stats'])

const replaceSnippetsInRoot = (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    config: any,
    snippetsMap: Map<string, unknown>
): void => {
    const names = config.snippets

    delete config.snippets

    if (!Array.isArray(names)) return

    const merged: Record<string, unknown> = {}

    for (const name of names) {
        const snippet = snippetsMap.get(name)

        if (!snippet) {
            consola.error(`Snippet ${name} not found`)
            continue
        }

        for (const part of Array.isArray(snippet) ? snippet : [snippet]) {
            if (!part || typeof part !== 'object' || Array.isArray(part)) continue

            Object.assign(merged, part)
        }
    }

    for (const [key, value] of Object.entries(merged)) {
        if (PROTECTED_ROOT_KEYS.has(key) || key in config) continue

        config[key] = value
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const replaceSnippetsInArray = (array: any[], snippetsMap: Map<string, unknown>): void => {
    for (let i = array.length - 1; i >= 0; i--) {
        const item = array[i]

        if (item.snippet) {
            const snippet = snippetsMap.get(item.snippet)

            if (snippet) {
                if (Array.isArray(snippet)) {
                    array.splice(i, 1, ...snippet)
                } else {
                    // eslint-disable-next-line no-param-reassign
                    array[i] = snippet
                }
            } else {
                consola.error(`Snippet ${item.snippet} not found`)
                array.splice(i, 1)
            }
        }
    }
}

export const ConfigValidationFeature = {
    validate: (
        editorRef: RefObject<editor.IStandaloneCodeEditor | null>,

        setResult: (message: string) => void,
        setIsConfigValid: (isValid: boolean) => void,
        snippetsMap: Map<
            string,
            GetSnippetsCommand.Response['response']['snippets'][number]['snippet']
        >
    ) => {
        try {
            if (!editorRef.current) return

            const currentValue = editorRef.current.getValue()

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            let clonedCurrentValue: any
            try {
                clonedCurrentValue = JSON.parse(currentValue)
            } catch {
                setResult(`${dayjs().format('HH:mm:ss')} | Invalid JSON.`)
                setIsConfigValid(false)
                return
            }

            replaceSnippetsInRoot(clonedCurrentValue, snippetsMap)

            if (clonedCurrentValue.outbounds) {
                replaceSnippetsInArray(clonedCurrentValue.outbounds, snippetsMap)
            }

            if (clonedCurrentValue.routing?.rules) {
                replaceSnippetsInArray(clonedCurrentValue.routing.rules, snippetsMap)
            }

            if (clonedCurrentValue.routing?.balancers) {
                replaceSnippetsInArray(clonedCurrentValue.routing.balancers, snippetsMap)
            }

            if (Array.isArray(clonedCurrentValue.inbounds)) {
                let found = false
                let foundNaive = false
                clonedCurrentValue.inbounds = clonedCurrentValue.inbounds.filter(
                    (item: {
                        protocol: string
                        tag: string
                        port: number
                        settings?: { transport: string }
                    }) => {
                        if (item.protocol === 'naive') {
                            if (
                                foundNaive ||
                                !item.tag?.trim() ||
                                !Number.isInteger(item.port) ||
                                item.port < 1024 ||
                                item.port > 65535 ||
                                item.port === 18447 ||
                                !item.settings
                            )
                                throw new Error(
                                    'Naive requires one unique inbound with a valid unprivileged port and settings'
                                )
                            foundNaive = true
                            return false
                        }
                        if (item.protocol !== 'mieru') return true
                        if (
                            found ||
                            !item.tag?.trim() ||
                            !Number.isInteger(item.port) ||
                            item.port < 1 ||
                            item.port > 65535 ||
                            !['TCP', 'UDP'].includes(item.settings?.transport ?? '')
                        ) {
                            throw new Error(
                                'Mieru requires one unique inbound, port 1–65535 and TCP or UDP'
                            )
                        }
                        found = true
                        return false
                    }
                )
            }
            const validationResult = window.XrayParseConfig(JSON.stringify(clonedCurrentValue))

            setResult(
                `${dayjs().format('HH:mm:ss')} | ${validationResult || 'Xray config is valid.'}`
            )
            setIsConfigValid(!validationResult)
        } catch (err: unknown) {
            const message = (err as Error).message
            if (message?.includes('Go program has already exited')) {
                setResult(`${dayjs().format('HH:mm:ss')} | WASM module crashed, restarting...`)
            } else {
                setResult(`${dayjs().format('HH:mm:ss')} | Validation error: ${message}`)
            }
            setIsConfigValid(false)
        }
    }
}
