import type { editor } from 'monaco-editor'
import type { RefObject } from 'react'

import {
    Button,
    Checkbox,
    Group,
    Modal,
    NumberInput,
    SegmentedControl,
    Select,
    Textarea,
    Stack,
    Text,
    TextInput
} from '@mantine/core'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

type NaiveSettings = {
    naiveTransport?: string
    naiveCongestion?: string
    naiveTcpKeepAlive?: number
    naiveTcpKeepAliveInterval?: number
    naiveDisableKeepAlive?: boolean
    naiveTcpFastOpen?: boolean
    naiveTcpMultiPath?: boolean
    naiveClientConcurrency?: number
    naiveClientWindowMiB?: number
    naiveClientUdpOverTcp?: boolean
    naiveClientQuicWindowMiB?: number
    naiveClientCongestion?: string
}
type NumericNaiveKey =
    | 'naiveTcpKeepAlive'
    | 'naiveTcpKeepAliveInterval'
    | 'naiveClientConcurrency'
    | 'naiveClientWindowMiB'
    | 'naiveClientQuicWindowMiB'
const numericNaiveKeys: NumericNaiveKey[] = [
    'naiveTcpKeepAlive',
    'naiveTcpKeepAliveInterval',
    'naiveClientConcurrency',
    'naiveClientWindowMiB',
    'naiveClientQuicWindowMiB'
]
const naiveSettingsKeys = [
    'naiveTransport',
    'naiveCongestion',
    ...numericNaiveKeys,
    'naiveDisableKeepAlive',
    'naiveTcpFastOpen',
    'naiveTcpMultiPath',
    'naiveClientUdpOverTcp',
    'naiveClientCongestion'
] as const
type NaiveForm = Omit<NaiveSettings, NumericNaiveKey> &
    Partial<Record<NumericNaiveKey, number | string>>
interface Entry {
    tag: string
    protocol: string
    port: number
    settings?: NaiveSettings & {
        transport?: string
        extraPortBindings?: { protocol: string; port?: number; portRange?: string }[]
        mtu?: number
        tcpIdleSeconds?: number
        multiplexing?: string
        handshakeMode?: string
        tlsMinVersion?: string
        tlsMaxVersion?: string
    }
}

export function MieruEditor({
    editorRef,
    protocol = 'mieru'
}: {
    editorRef: RefObject<editor.IStandaloneCodeEditor | null>
    protocol?: 'mieru' | 'naive'
}) {
    const naive = protocol === 'naive'
    const title = naive ? 'NaiveProxy' : 'Mieru'
    const defaultPort = naive ? 18446 : 18443
    const ru = useTranslation().i18n.language.startsWith('ru')
    const [opened, open] = useState(false)
    const [tag, setTag] = useState('')
    const [port, setPort] = useState<number | string>(defaultPort)
    const [transport, setTransport] = useState('TCP')
    const [extraPorts, setExtraPorts] = useState('')
    const [mtu, setMtu] = useState<number | string>('')
    const [tcpIdleSeconds, setTcpIdleSeconds] = useState<number | string>('')
    const [multiplexing, setMultiplexing] = useState<string | null>(null)
    const [handshakeMode, setHandshakeMode] = useState<string | null>(null)
    const [tlsMin, setTlsMin] = useState<string | null>(null)
    const [tlsMax, setTlsMax] = useState<string | null>(null)
    const [naiveForm, setNaiveForm] = useState<NaiveForm>({})
    const updateNaive = <K extends keyof NaiveForm>(key: K, value: NaiveForm[K]) =>
        setNaiveForm((form) => ({ ...form, [key]: value }))
    const [error, setError] = useState('')
    const [exists, setExists] = useState(false)
    const read = () => {
        const profile = JSON.parse(editorRef.current?.getValue() ?? '')
        const entries: Entry[] = profile.inbounds ?? []
        const current = entries.find((i) => i.protocol === protocol)
        return { profile, entries, current }
    }
    const show = () => {
        open(true)
        setError('')
        try {
            const { current } = read()
            setExists(!!current)
            setTag(current?.tag ?? protocol.toUpperCase())
            setPort(current?.port ?? defaultPort)
            setTransport(current?.settings?.transport ?? 'TCP')
            setExtraPorts(
                (current?.settings?.extraPortBindings ?? [])
                    .map((b) => b.protocol + ':' + (b.portRange ?? b.port))
                    .join('\n')
            )
            setMtu(current?.settings?.mtu ?? '')
            setTcpIdleSeconds(current?.settings?.tcpIdleSeconds ?? '')
            setMultiplexing(current?.settings?.multiplexing ?? null)
            setHandshakeMode(current?.settings?.handshakeMode ?? null)
            setTlsMin(current?.settings?.tlsMinVersion ?? null)
            setTlsMax(current?.settings?.tlsMaxVersion ?? null)
            setNaiveForm(
                Object.fromEntries(naiveSettingsKeys.map((key) => [key, current?.settings?.[key]]))
            )
        } catch {
            setError('Invalid JSON')
        }
    }
    const apply = (remove: boolean) => {
        const model = editorRef.current?.getModel()
        if (!model) return
        const { profile, entries, current } = read()
        if (
            !remove &&
            (!tag.trim() || entries.some((i) => i !== current && i.tag === tag.trim()))
        ) {
            setError(ru ? 'Укажите уникальный тег' : 'Enter a unique tag')
            return
        }
        const settings = { ...current?.settings }
        if (!remove && naive) {
            if (
                (tlsMin === '1.3' && tlsMax === '1.2') ||
                (naiveForm.naiveTransport === 'h3' && (tlsMin === '1.2' || tlsMax === '1.2'))
            ) {
                setError(ru ? 'Некорректный диапазон TLS' : 'Invalid TLS version range')
                return
            }
            if (tlsMin) settings.tlsMinVersion = tlsMin
            else delete settings.tlsMinVersion
            if (tlsMax) settings.tlsMaxVersion = tlsMax
            else delete settings.tlsMaxVersion
            for (const key of numericNaiveKeys) {
                const value = naiveForm[key]
                const max =
                    key === 'naiveClientConcurrency' ? 8 : key.includes('Window') ? 128 : 3600
                if (value === undefined || value === '') delete settings[key]
                else if (
                    typeof value === 'number' &&
                    Number.isInteger(value) &&
                    value >= 1 &&
                    value <= max
                )
                    settings[key] = value
                else {
                    setError(
                        ru ? 'Некорректное числовое значение Naive' : 'Invalid Naive numeric option'
                    )
                    return
                }
            }
            for (const key of [
                'naiveTransport',
                'naiveCongestion',
                'naiveClientCongestion'
            ] as const) {
                if (naiveForm[key]) settings[key] = naiveForm[key]
                else delete settings[key]
            }
            for (const key of [
                'naiveDisableKeepAlive',
                'naiveTcpFastOpen',
                'naiveTcpMultiPath',
                'naiveClientUdpOverTcp'
            ] as const) {
                if (naiveForm[key]) settings[key] = true
                else delete settings[key]
            }
        } else if (!remove) {
            const seen = new Set([transport + ':' + port])
            const bindings: NonNullable<Entry['settings']>['extraPortBindings'] = []
            for (const line of extraPorts
                .split(/\n/)
                .map((v) => v.trim())
                .filter(Boolean)) {
                const match = /^(TCP|UDP):(\d{1,5})(?:-(\d{1,5}))?$/.exec(line)
                const first = Number(match?.[2])
                const last = Number(match?.[3] ?? match?.[2])
                if (
                    !match ||
                    first < 1 ||
                    last > 65535 ||
                    first > last ||
                    last - first >= 64 ||
                    bindings.length >= 32
                ) {
                    setError(ru ? 'Некорректный порт или диапазон' : 'Invalid port or range')
                    return
                }
                for (let p = first; p <= last; p++) {
                    const key = match[1] + ':' + p
                    if (seen.has(key) || seen.size >= 64) {
                        setError(
                            ru
                                ? 'Повторяющиеся порты или превышен лимит 64'
                                : 'Duplicate ports or 64-port limit exceeded'
                        )
                        return
                    }
                    seen.add(key)
                }
                bindings.push(
                    match[3]
                        ? { protocol: match[1], portRange: first + '-' + last }
                        : { protocol: match[1], port: first }
                )
            }
            if (tcpIdleSeconds === '') delete settings.tcpIdleSeconds
            else if (
                typeof tcpIdleSeconds === 'number' &&
                Number.isInteger(tcpIdleSeconds) &&
                tcpIdleSeconds >= 60 &&
                tcpIdleSeconds <= 86400
            )
                settings.tcpIdleSeconds = tcpIdleSeconds
            else {
                setError(
                    ru ? 'TCP idle timeout: 60–86400 секунд' : 'TCP idle timeout: 60–86400 seconds'
                )
                return
            }
            if (multiplexing) settings.multiplexing = multiplexing
            else delete settings.multiplexing
            if (handshakeMode) settings.handshakeMode = handshakeMode
            else delete settings.handshakeMode
            settings.transport = transport
            if (bindings.length) settings.extraPortBindings = bindings
            else delete settings.extraPortBindings
            if (mtu === '') delete settings.mtu
            else if (typeof mtu === 'number' && Number.isInteger(mtu) && mtu >= 1280 && mtu <= 1500)
                settings.mtu = mtu
            else {
                setError(ru ? 'MTU: от 1280 до 1500' : 'MTU: 1280–1500')
                return
            }
        }
        const updated = {
            ...current,
            tag: tag.trim(),
            protocol,
            port: Number(port),
            settings
        }
        profile.inbounds = remove
            ? entries.filter((i) => i !== current)
            : current
              ? entries.map((i) => (i === current ? updated : i))
              : [...entries, updated]
        editorRef.current?.pushUndoStop()
        editorRef.current?.executeEdits(protocol, [
            { range: model.getFullModelRange(), text: JSON.stringify(profile, null, 2) }
        ])
        editorRef.current?.pushUndoStop()
        open(false)
    }
    return (
        <>
            <Button onClick={show} variant="light">
                {title}
            </Button>
            <Modal
                opened={opened}
                onClose={() => open(false)}
                title={ru ? `Вход ${title}` : `${title} inbound`}
                centered
            >
                <Stack>
                    <TextInput
                        label={ru ? 'Тег' : 'Tag'}
                        value={tag}
                        onChange={(e) => setTag(e.currentTarget.value)}
                    />
                    <NumberInput
                        label={ru ? 'Порт ноды' : 'Node port'}
                        value={port}
                        onChange={setPort}
                        min={naive ? 1024 : 1}
                        max={65535}
                        allowDecimal={false}
                    />
                    {!naive && (
                        <SegmentedControl
                            data={['TCP', 'UDP']}
                            value={transport}
                            onChange={setTransport}
                        />
                    )}
                    {!naive && (
                        <>
                            <Textarea
                                label={ru ? 'Дополнительные порты' : 'Additional ports'}
                                description={
                                    ru
                                        ? 'Один порт или диапазон на строку. До 64 портов с основным. Нужна публикация портов на ноде.'
                                        : 'One port or range per line. Up to 64 including primary. Publish ports on the node.'
                                }
                                placeholder={'TCP:20000-20010\nUDP:20011'}
                                value={extraPorts}
                                onChange={(e) => setExtraPorts(e.currentTarget.value)}
                                autosize
                                minRows={2}
                            />
                            <NumberInput
                                label={
                                    ru
                                        ? 'Тайм-аут неактивного TCP (сек.)'
                                        : 'TCP idle timeout (seconds)'
                                }
                                placeholder={ru ? 'Отключён' : 'Disabled'}
                                value={tcpIdleSeconds}
                                onChange={setTcpIdleSeconds}
                                min={60}
                                max={86400}
                                allowDecimal={false}
                            />
                            <Select
                                label="Multiplexing"
                                description={
                                    ru
                                        ? 'Для клиентов с поддержкой формата mierus://.'
                                        : 'For clients supporting mierus:// options.'
                                }
                                data={['DEFAULT', 'OFF', 'LOW', 'MIDDLE', 'HIGH'].map((value) => ({
                                    value: 'MULTIPLEXING_' + value,
                                    label: value
                                }))}
                                value={multiplexing}
                                onChange={setMultiplexing}
                                clearable
                            />
                            <Select
                                label="Handshake"
                                data={['DEFAULT', 'STANDARD', 'NO_WAIT'].map((value) => ({
                                    value: 'HANDSHAKE_' + value,
                                    label: value
                                }))}
                                value={handshakeMode}
                                onChange={setHandshakeMode}
                                clearable
                            />
                            <NumberInput
                                label="MTU (UDP)"
                                placeholder={ru ? 'По умолчанию' : 'Default'}
                                value={mtu}
                                onChange={setMtu}
                                min={1280}
                                max={1500}
                                allowDecimal={false}
                            />
                        </>
                    )}
                    {naive && (
                        <>
                            <Select
                                label={ru ? 'Транспорт Naive' : 'Naive transport'}
                                data={[
                                    { value: 'h2', label: 'HTTP/2 (TCP)' },
                                    { value: 'h3', label: 'HTTP/3 (QUIC / UDP)' }
                                ]}
                                value={naiveForm.naiveTransport ?? 'h2'}
                                onChange={(v) => updateNaive('naiveTransport', v ?? 'h2')}
                            />
                            {naiveForm.naiveTransport === 'h3' ? (
                                <>
                                    <Text size="sm" c="orange">
                                        {ru
                                            ? 'HTTP/3 требует обновлённую ноду, открытый UDP-порт и TLS 1.3. HTTP/2 в этом профиле не используется.'
                                            : 'HTTP/3 requires an updated node, published UDP port and TLS 1.3. HTTP/2 is not used in this profile.'}
                                    </Text>
                                    <Select
                                        label={
                                            ru
                                                ? 'QUIC congestion control (сервер)'
                                                : 'Server QUIC congestion control'
                                        }
                                        data={[
                                            'bbr',
                                            'bbr_standard',
                                            'bbr2',
                                            'bbr2_variant',
                                            'cubic',
                                            'reno'
                                        ]}
                                        value={naiveForm.naiveCongestion ?? null}
                                        onChange={(v) =>
                                            updateNaive('naiveCongestion', v ?? undefined)
                                        }
                                        clearable
                                    />
                                    <Select
                                        label={
                                            ru
                                                ? 'QUIC congestion control (клиент)'
                                                : 'Client QUIC congestion control'
                                        }
                                        data={['bbr', 'bbr2', 'cubic', 'reno']}
                                        value={naiveForm.naiveClientCongestion ?? null}
                                        onChange={(v) =>
                                            updateNaive('naiveClientCongestion', v ?? undefined)
                                        }
                                        clearable
                                    />
                                    <NumberInput
                                        label={
                                            ru
                                                ? 'Окно QUIC-сессии (МБ)'
                                                : 'QUIC session window (MB)'
                                        }
                                        value={naiveForm.naiveClientQuicWindowMiB ?? ''}
                                        onChange={(v) => updateNaive('naiveClientQuicWindowMiB', v)}
                                        min={1}
                                        max={128}
                                        allowDecimal={false}
                                    />
                                </>
                            ) : (
                                <>
                                    <Checkbox
                                        label={
                                            ru ? 'Отключить TCP KeepAlive' : 'Disable TCP KeepAlive'
                                        }
                                        checked={naiveForm.naiveDisableKeepAlive ?? false}
                                        onChange={(e) =>
                                            updateNaive(
                                                'naiveDisableKeepAlive',
                                                e.currentTarget.checked
                                            )
                                        }
                                    />
                                    <NumberInput
                                        label={
                                            ru ? 'TCP KeepAlive (сек.)' : 'TCP KeepAlive (seconds)'
                                        }
                                        value={naiveForm.naiveTcpKeepAlive ?? ''}
                                        disabled={naiveForm.naiveDisableKeepAlive}
                                        onChange={(v) => updateNaive('naiveTcpKeepAlive', v)}
                                        min={1}
                                        max={3600}
                                        allowDecimal={false}
                                    />
                                    <NumberInput
                                        label={
                                            ru
                                                ? 'Интервал TCP KeepAlive (сек.)'
                                                : 'TCP KeepAlive interval (seconds)'
                                        }
                                        value={naiveForm.naiveTcpKeepAliveInterval ?? ''}
                                        disabled={naiveForm.naiveDisableKeepAlive}
                                        onChange={(v) =>
                                            updateNaive('naiveTcpKeepAliveInterval', v)
                                        }
                                        min={1}
                                        max={3600}
                                        allowDecimal={false}
                                    />
                                    <Checkbox
                                        label="TCP Fast Open"
                                        checked={naiveForm.naiveTcpFastOpen ?? false}
                                        onChange={(e) =>
                                            updateNaive('naiveTcpFastOpen', e.currentTarget.checked)
                                        }
                                    />
                                    <Checkbox
                                        label="Multipath TCP"
                                        checked={naiveForm.naiveTcpMultiPath ?? false}
                                        onChange={(e) =>
                                            updateNaive(
                                                'naiveTcpMultiPath',
                                                e.currentTarget.checked
                                            )
                                        }
                                    />
                                </>
                            )}
                            <NumberInput
                                label={
                                    ru
                                        ? 'Параллельные соединения клиента (1–8)'
                                        : 'Client concurrent connections (1–8)'
                                }
                                description={
                                    ru
                                        ? 'Для JSON-подписки совместимых клиентов. Больше соединений — выше заметность.'
                                        : 'For compatible JSON clients. More connections reduce traffic-analysis resistance.'
                                }
                                value={naiveForm.naiveClientConcurrency ?? ''}
                                onChange={(v) => updateNaive('naiveClientConcurrency', v)}
                                min={1}
                                max={8}
                                allowDecimal={false}
                            />
                            <NumberInput
                                label={
                                    ru ? 'Окно приёма клиента (МБ)' : 'Client receive window (MB)'
                                }
                                value={naiveForm.naiveClientWindowMiB ?? ''}
                                onChange={(v) => updateNaive('naiveClientWindowMiB', v)}
                                min={1}
                                max={128}
                                allowDecimal={false}
                            />
                            <Checkbox
                                label="UDP over TCP (JSON)"
                                checked={naiveForm.naiveClientUdpOverTcp ?? false}
                                onChange={(e) =>
                                    updateNaive('naiveClientUdpOverTcp', e.currentTarget.checked)
                                }
                            />
                            <Select
                                label={ru ? 'Минимальная версия TLS' : 'Minimum TLS version'}
                                data={['1.2', '1.3']}
                                placeholder={ru ? 'По умолчанию' : 'Default'}
                                value={tlsMin}
                                onChange={setTlsMin}
                                clearable
                            />
                            <Select
                                label={ru ? 'Максимальная версия TLS' : 'Maximum TLS version'}
                                data={['1.2', '1.3']}
                                placeholder={ru ? 'По умолчанию' : 'Default'}
                                value={tlsMax}
                                onChange={setTlsMax}
                                clearable
                            />
                        </>
                    )}
                    <Text size="sm">
                        {ru
                            ? 'Сохраните профиль, включите вход на ноде, привяжите хост и выберите вход в скваде. Порт должен быть открыт на ноде.'
                            : 'Save the profile, enable the inbound on the node, link a host and grant it to a squad. Publish the port on the node.'}
                    </Text>
                    {naive && (
                        <Text size="sm">
                            {ru
                                ? 'На ноде нужен NAIVE_ENABLED=true, доверенный TLS-сертификат и постоянный том /var/lib/naive.'
                                : 'The node requires NAIVE_ENABLED=true, a trusted TLS certificate and persistent /var/lib/naive.'}
                        </Text>
                    )}
                    {error && <Text c="red">{error}</Text>}
                    <Group justify="space-between">
                        {exists && (
                            <Button
                                color="red"
                                variant="subtle"
                                disabled={error === 'Invalid JSON'}
                                onClick={() => apply(true)}
                            >
                                {ru ? 'Убрать из профиля' : 'Remove from profile'}
                            </Button>
                        )}
                        <Button
                            disabled={
                                error === 'Invalid JSON' ||
                                !Number.isInteger(port) ||
                                Number(port) < (naive ? 1024 : 1) ||
                                (naive && Number(port) === 18447) ||
                                Number(port) > 65535
                            }
                            onClick={() => apply(false)}
                        >
                            {ru ? 'Применить' : 'Apply'}
                        </Button>
                    </Group>
                </Stack>
            </Modal>
        </>
    )
}
