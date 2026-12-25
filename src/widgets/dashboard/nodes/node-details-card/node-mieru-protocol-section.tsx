import { Badge, Button, Group, Skeleton, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useTranslation } from 'react-i18next'
import { TbNetwork } from 'react-icons/tb'

import { useGetNodeMetadata } from '@shared/api/hooks'

import { getMieruEndpoint, getMieruSettings } from './node-mieru-settings'
import { NodeMieruSettingsModal } from './node-mieru-settings.modal'

interface IProps {
    nodeAddress: string
    nodeUuid: string
}

/** Mieru is a separate node engine, never an Xray inbound. */
export const NodeMieruProtocolSection = ({ nodeAddress, nodeUuid }: IProps) => {
    const { t } = useTranslation()
    const { data, isError, isLoading, refetch } = useGetNodeMetadata({
        route: { uuid: nodeUuid }
    })

    const metadata = (data?.metadata ?? {}) as Record<string, unknown>
    const settings = getMieruSettings(metadata)
    const endpoint = getMieruEndpoint(settings, nodeAddress)

    const openSettings = () => {
        if (!data || isError) return

        const modalId: string = modals.open({
            centered: true,
            size: 'md',
            title: 'Mieru settings',
            children: (
                <NodeMieruSettingsModal
                    metadata={metadata}
                    nodeAddress={nodeAddress}
                    nodeUuid={nodeUuid}
                    onClose={() => modals.close(modalId)}
                />
            )
        })
    }

    return (
        <Stack gap="xs">
            <Group gap="xs" justify="space-between">
                <Group gap="xs">
                    <TbNetwork size={20} />
                    <Text fw={600} size="sm">
                        Mieru
                    </Text>
                    {!isLoading && !isError && data && (
                        <Badge color={endpoint ? 'teal' : settings.enabled ? 'orange' : 'gray'}>
                            {endpoint
                                ? `${settings.protocol} · ${settings.port}`
                                : settings.enabled
                                  ? 'Invalid port/address'
                                  : 'OFF'}
                        </Badge>
                    )}
                </Group>
                {isError ? (
                    <Button onClick={() => void refetch()} size="xs" variant="subtle">
                        Retry
                    </Button>
                ) : (
                    <Button
                        disabled={!data || isLoading}
                        onClick={openSettings}
                        size="xs"
                        variant="light"
                    >
                        {t('common.action.edit')}
                    </Button>
                )}
            </Group>
            {isLoading ? (
                <Skeleton height={18} />
            ) : isError || !data ? (
                <Text c="dimmed" size="xs">
                    Unable to load Mieru settings.
                </Text>
            ) : (
                <Text c="dimmed" size="xs" style={{ overflowWrap: 'anywhere' }}>
                    {endpoint
                        ? `${endpoint} · configured for subscriptions`
                        : 'Separate engine · not an Xray inbound'}
                </Text>
            )}
        </Stack>
    )
}
