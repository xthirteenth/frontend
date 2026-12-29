import {
    Alert,
    Button,
    Group,
    NumberInput,
    PasswordInput,
    Select,
    Stack,
    Switch,
    Text,
    Textarea,
    TextInput
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'

import { instance } from '@shared/api'

type PortRoute = { protocol: 'TCP' | 'UDP'; exitPort: number | string; entryPort: number | string }
const emptyRoute = (): PortRoute => ({ protocol: 'TCP', exitPort: '', entryPort: '' })
const record = (value: unknown): Record<string, unknown> =>
    value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {}
interface IProps {
    nodeUuid: string
    metadata: Record<string, unknown>
    initialEnabled?: boolean
    onSaved: () => void
}

export const NodeCascadeSettings = ({ nodeUuid, metadata, onSaved, initialEnabled }: IProps) => {
    const cascade = record(record(metadata.aexva).cascade)
    const [pending, setPending] = useState(false)
    const savedRoutes = Array.isArray(cascade.routes) ? (cascade.routes as PortRoute[]) : []
    const form = useForm({
        initialValues: {
            enabled: initialEnabled ?? cascade.enabled === true,
            mode: cascade.mode === 'both' ? 'both' : 'only',
            entryAddress: typeof cascade.entryAddress === 'string' ? cascade.entryAddress : '',
            entryHostname: typeof cascade.entryHostname === 'string' ? cascade.entryHostname : '',
            countryCode: typeof cascade.countryCode === 'string' ? cascade.countryCode : '',
            controlPort: typeof cascade.controlPort === 'number' ? cascade.controlPort : 9443,
            tunnelAddress:
                typeof cascade.targetAddress === 'string' &&
                cascade.targetAddress !== cascade.exitAddress
                    ? cascade.targetAddress
                    : '',
            token: '',
            certificate: '',
            routes: savedRoutes.length ? savedRoutes : [emptyRoute()]
        }
    })
    const save = async () => {
        setPending(true)
        try {
            await instance.post('/api/metadata/node/' + nodeUuid + '/aexva-cascade', {
                version: 2,
                ...form.values,
                countryCode: form.values.countryCode.trim().toUpperCase(),
                entryAddress: form.values.entryAddress.trim(),
                entryHostname: form.values.entryHostname.trim(),
                tunnelAddress: form.values.tunnelAddress.trim(),
                token: form.values.token.trim(),
                certificate: form.values.certificate.trim()
            })
            form.setFieldValue('token', '')
            notifications.show({
                title: 'Cascade',
                message: form.values.enabled
                    ? 'Relay routes saved'
                    : 'Cascade removed from new subscriptions',
                color: 'teal'
            })
            onSaved()
        } catch {
            notifications.show({
                title: 'Cascade',
                message:
                    'Configuration rejected. Check relay token, certificate, target, hostname and port mappings.',
                color: 'red'
            })
        } finally {
            setPending(false)
        }
    }
    return (
        <Stack gap="sm">
            <Switch
                label="Enable node cascade"
                checked={form.values.enabled}
                onChange={(e) => form.setFieldValue('enabled', e.currentTarget.checked)}
                disabled={pending}
            />
            {form.values.enabled ? (
                <>
                    <Select
                        label="Subscription mode"
                        data={[
                            { value: 'only', label: 'Cascade only' },
                            { value: 'both', label: 'Direct and cascade' }
                        ]}
                        allowDeselect={false}
                        {...form.getInputProps('mode')}
                    />
                    <TextInput
                        label="Entry IPv4"
                        placeholder="Public relay IP"
                        {...form.getInputProps('entryAddress')}
                    />
                    <TextInput
                        label="Entry TLS hostname (NaiveProxy)"
                        description="DNS must point to the relay; the exit TLS certificate must cover this hostname."
                        {...form.getInputProps('entryHostname')}
                    />
                    <TextInput
                        label="Entry country (ISO code)"
                        maxLength={2}
                        {...form.getInputProps('countryCode')}
                    />
                    <NumberInput
                        label="Control API port"
                        min={1024}
                        max={65535}
                        allowDecimal={false}
                        {...form.getInputProps('controlPort')}
                    />
                    <TextInput
                        label="Exit WireGuard IPv4 (optional)"
                        description="Use only when the relay and exit already have a working WireGuard tunnel. Leave blank for direct forwarding."
                        {...form.getInputProps('tunnelAddress')}
                    />
                    <PasswordInput
                        label="Relay management token"
                        description="Generated by install-v2.sh; not SSH or subscription credentials. Not stored in the panel."
                        autoComplete="new-password"
                        {...form.getInputProps('token')}
                    />
                    <Textarea
                        label="Relay management TLS certificate (PEM)"
                        minRows={2}
                        autosize
                        {...form.getInputProps('certificate')}
                    />
                    <Text fw={600} size="sm">
                        Public port → exit port
                    </Text>
                    <Text c="dimmed" size="xs">
                        Map every active VLESS, Mieru and Naive port, including UDP/QUIC and any
                        Mieru ranges you want to publish. The relay must be started with these
                        public listeners.
                    </Text>
                    {form.values.routes.map((_, index) => (
                        <Group key={index} align="end" gap="xs" wrap="nowrap">
                            <Select
                                label="Transport"
                                data={['TCP', 'UDP']}
                                allowDeselect={false}
                                w={90}
                                {...form.getInputProps(`routes.${index}.protocol`)}
                            />
                            <NumberInput
                                label="Entry"
                                min={1}
                                max={65535}
                                allowDecimal={false}
                                w={110}
                                {...form.getInputProps(`routes.${index}.entryPort`)}
                            />
                            <NumberInput
                                label="Exit"
                                min={1}
                                max={65535}
                                allowDecimal={false}
                                w={110}
                                {...form.getInputProps(`routes.${index}.exitPort`)}
                            />
                            <Button
                                type="button"
                                color="red"
                                variant="subtle"
                                size="xs"
                                disabled={form.values.routes.length === 1}
                                onClick={() => form.removeListItem('routes', index)}
                            >
                                ×
                            </Button>
                        </Group>
                    ))}
                    <Button
                        type="button"
                        variant="light"
                        disabled={form.values.routes.length >= 64}
                        onClick={() => form.insertListItem('routes', emptyRoute())}
                    >
                        Add port mapping
                    </Button>
                </>
            ) : (
                <Alert color="yellow">
                    Disabling withdraws cascade endpoints from new subscriptions. Stop the entry
                    relay separately to invalidate cached routes.
                </Alert>
            )}
            <Group justify="flex-end">
                <Button loading={pending} type="button" onClick={() => void save()}>
                    Save cascade settings
                </Button>
            </Group>
        </Stack>
    )
}
