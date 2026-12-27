import type { editor } from 'monaco-editor'
import type { RefObject } from 'react'

import {
    Button,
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

interface Entry {
    tag: string
    protocol: string
    port: number
    settings?: {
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
            if (tlsMin === '1.3' && tlsMax === '1.2') {
                setError(ru ? 'Некорректный диапазон TLS' : 'Invalid TLS version range')
                return
            }
            if (tlsMin) settings.tlsMinVersion = tlsMin
            else delete settings.tlsMinVersion
            if (tlsMax) settings.tlsMaxVersion = tlsMax
            else delete settings.tlsMaxVersion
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
