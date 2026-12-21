import {
    Button,
    Group,
    NumberInput,
    PasswordInput,
    Stack,
    Text,
    Textarea,
    TextInput
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { notifications } from '@mantine/notifications'
import { useState } from 'react'

import { instance } from '@shared/api'

interface IProps {
    nodeUuid: string
    metadata: Record<string, unknown>
    onSaved: () => void
}

export const NodeCascadeSettings = ({ nodeUuid, metadata, onSaved }: IProps) => {
    const aexva = (metadata.aexva ?? {}) as Record<string, unknown>
    const cascade = (aexva.cascade ?? {}) as Record<string, unknown>
    const [pending, setPending] = useState(false)
    const form = useForm({
        initialValues: {
            entryAddress: typeof cascade.entryAddress === 'string' ? cascade.entryAddress : '',
            entryPort: typeof cascade.entryPort === 'number' ? cascade.entryPort : 8443,
            countryCode: typeof cascade.countryCode === 'string' ? cascade.countryCode : 'RU',
            controlPort: 9443,
            username: 'aexva',
            password: '',
            certificate: ''
        }
    })
    const save = async (enabled: boolean) => {
        setPending(true)
        try {
            await instance.post('/api/metadata/node/' + nodeUuid + '/aexva-cascade', {
                ...(enabled ? form.values : {}),
                enabled
            })
            form.setFieldValue('password', '')
            notifications.show({
                title: 'Cascade',
                message: enabled ? 'Relay configured' : 'Cascade removed from subscriptions',
                color: 'teal'
            })
            onSaved()
        } catch {
            notifications.show({
                title: 'Cascade',
                message:
                    'Configuration failed. Check saved Mieru settings and relay credentials, port and certificate.',
                color: 'red'
            })
        } finally {
            setPending(false)
        }
    }
    return (
        <Stack gap="sm">
            <Text fw={600}>Cascade · {cascade.enabled === true ? 'Enabled' : 'Disabled'}</Text>
            <Text c="dimmed" size="xs">
                Save direct Mieru settings first. Install the relay on the entry server, then enter
                its management credentials below. Direct connections remain available.
            </Text>
            <TextInput label="Entry public IPv4" {...form.getInputProps('entryAddress')} />
            <TextInput label="Entry country (ISO code)" {...form.getInputProps('countryCode')} />
            <NumberInput
                label="Entry traffic port"
                min={1024}
                max={65535}
                allowDecimal={false}
                {...form.getInputProps('entryPort')}
            />
            <NumberInput
                label="Relay management port"
                min={1024}
                max={65535}
                allowDecimal={false}
                {...form.getInputProps('controlPort')}
            />
            <TextInput
                label="Relay username"
                autoComplete="off"
                {...form.getInputProps('username')}
            />
            <PasswordInput
                label="Relay password (not SSH)"
                autoComplete="new-password"
                {...form.getInputProps('password')}
            />
            <Textarea
                label="Relay TLS certificate (PEM)"
                minRows={3}
                autosize
                {...form.getInputProps('certificate')}
            />
            <Group justify="flex-end">
                {cascade.enabled === true && (
                    <Button
                        color="red"
                        variant="subtle"
                        disabled={pending}
                        type="button"
                        onClick={() => void save(false)}
                    >
                        Disable cascade
                    </Button>
                )}
                <Button loading={pending} type="button" onClick={() => void save(true)}>
                    Configure cascade
                </Button>
            </Group>
        </Stack>
    )
}
