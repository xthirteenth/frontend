import { Button, Group, NumberInput, Select, Stack, Switch, Text, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { useQueryClient } from '@tanstack/react-query'

import { useUpsertNodeMetadata } from '@shared/api/hooks'
import { nodesQueryKeys } from '@shared/api/hooks/nodes/nodes.query.hooks'

import { NodeCascadeSettings } from './node-cascade-settings'

interface IProps {
    nodeAddress: string
    nodeUuid: string
    metadata: Record<string, unknown>
    onClose: () => void
}

interface IMieruSettings {
    address: string
    enabled: boolean
    port: number
    protocol: 'TCP' | 'UDP'
}

const getMieruSettings = (metadata: Record<string, unknown>): IMieruSettings => {
    const aexva = metadata.aexva
    const aexvaMetadata =
        aexva && typeof aexva === 'object' ? (aexva as Record<string, unknown>) : {}
    const mieru = aexvaMetadata.mieru
    const settings = mieru && typeof mieru === 'object' ? (mieru as Record<string, unknown>) : {}

    return {
        enabled: settings.enabled === true,
        address: typeof settings.address === 'string' ? settings.address : '',
        port: typeof settings.port === 'number' ? settings.port : 0,
        protocol: settings.protocol === 'UDP' ? 'UDP' : 'TCP'
    }
}

export const NodeMieruSettingsModal = ({ nodeAddress, nodeUuid, metadata, onClose }: IProps) => {
    const queryClient = useQueryClient()
    const initialSettings = getMieruSettings(metadata)
    const form = useForm<IMieruSettings>({
        mode: 'controlled',
        initialValues: initialSettings,
        validate: {
            port: (value, values) =>
                values.enabled && (!Number.isInteger(value) || value < 1 || value > 65535)
                    ? 'Set a port from 1 to 65535'
                    : null,
            address: (value) =>
                value.trim() && /[\s/@?#]/.test(value.trim())
                    ? 'Enter a hostname or IP address without a scheme or path'
                    : null
        }
    })

    const { mutate: saveMetadata, isPending } = useUpsertNodeMetadata({
        route: { uuid: nodeUuid },
        mutationFns: {
            onSuccess: async (result) => {
                queryClient.setQueryData(
                    nodesQueryKeys.getNodeMetadata({ uuid: nodeUuid }).queryKey,
                    result
                )
                await queryClient.invalidateQueries({
                    queryKey: nodesQueryKeys.getNodeMetadata({ uuid: nodeUuid }).queryKey
                })
                onClose()
            }
        }
    })

    const handleSubmit = form.onSubmit((values) => {
        const existingAexva =
            metadata.aexva && typeof metadata.aexva === 'object'
                ? (metadata.aexva as Record<string, unknown>)
                : {}
        const nextMetadata = {
            ...metadata,
            aexva: {
                ...existingAexva,
                mieru: {
                    enabled: values.enabled,
                    ...(values.address.trim() ? { address: values.address.trim() } : {}),
                    port: values.port,
                    protocol: values.protocol
                }
            }
        }

        saveMetadata({ variables: { metadata: nextMetadata } })
    })

    return (
        <form onSubmit={handleSubmit}>
            <Stack gap="md">
                <Switch
                    checked={form.values.enabled}
                    label="Enable Mieru on this node"
                    onChange={(event) => form.setFieldValue('enabled', event.currentTarget.checked)}
                />
                <TextInput
                    label="Public address (optional)"
                    description={`Leave empty to use the node address: ${nodeAddress}`}
                    placeholder={nodeAddress}
                    {...form.getInputProps('address')}
                />
                <NumberInput
                    label="Mieru port"
                    description="Must match MIERU_PORT in the Node container."
                    min={0}
                    max={65535}
                    allowDecimal={false}
                    allowNegative={false}
                    {...form.getInputProps('port')}
                />
                <Select
                    label="Transport protocol"
                    data={['TCP', 'UDP']}
                    allowDeselect={false}
                    {...form.getInputProps('protocol')}
                />
                <Text c="dimmed" size="xs">
                    The Node container must also have MIERU_ENABLED=true and the same MIERU_PORT.
                    Open that port in the node firewall and provider firewall.
                </Text>
                <NodeCascadeSettings
                    nodeUuid={nodeUuid}
                    metadata={metadata}
                    onSaved={() => {
                        void queryClient.invalidateQueries({
                            queryKey: nodesQueryKeys.getNodeMetadata({ uuid: nodeUuid }).queryKey
                        })
                        onClose()
                    }}
                />
                <Group justify="flex-end">
                    <Button color="gray" onClick={onClose} variant="subtle">
                        Cancel
                    </Button>
                    <Button loading={isPending} type="submit">
                        Save settings
                    </Button>
                </Group>
            </Stack>
        </form>
    )
}
