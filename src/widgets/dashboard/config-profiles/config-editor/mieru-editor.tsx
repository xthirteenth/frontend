import type { editor } from 'monaco-editor'
import type { RefObject } from 'react'

import {
    Button,
    Group,
    Modal,
    NumberInput,
    SegmentedControl,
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
    settings?: { transport?: string }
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
        const updated = {
            ...current,
            tag: tag.trim(),
            protocol,
            port: Number(port),
            settings: naive ? {} : { ...current?.settings, transport }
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
