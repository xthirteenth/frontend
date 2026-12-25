export interface IMieruSettings {
    address: string
    enabled: boolean
    port: number
    protocol: 'TCP' | 'UDP'
}

export const getMieruSettings = (metadata: Record<string, unknown>): IMieruSettings => {
    const aexva = metadata.aexva
    const aexvaMetadata =
        aexva && typeof aexva === 'object' ? (aexva as Record<string, unknown>) : {}
    const mieru = aexvaMetadata.mieru
    const settings = mieru && typeof mieru === 'object' ? (mieru as Record<string, unknown>) : {}

    return {
        enabled: settings.enabled === true,
        address: typeof settings.address === 'string' ? settings.address : '',
        port:
            typeof settings.port === 'number' && Number.isInteger(settings.port)
                ? settings.port
                : 0,
        protocol: settings.protocol === 'UDP' ? 'UDP' : 'TCP'
    }
}

export const getMieruEndpoint = (settings: IMieruSettings, nodeAddress: string): string | null => {
    if (!settings.enabled || settings.port < 1 || settings.port > 65535) return null

    const address = settings.address.trim() || nodeAddress.trim()
    if (!address) return null
    const host = address.includes(':') && !address.startsWith('[') ? `[${address}]` : address
    return `${host}:${settings.port}`
}
