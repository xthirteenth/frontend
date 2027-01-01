import { Badge, Group, Stack, Text, Tooltip } from '@mantine/core'
import { useQuery } from '@tanstack/react-query'

import { instance } from '@shared/api'

type State = 'disabled' | 'idle' | 'online' | 'sync-required' | 'unknown'
type Health = { xray: State; mieru: State; naive: State; checkedAt: string }
const labels: Record<State, { label: string; color: string }> = {
    online: { label: 'Online', color: 'teal' },
    idle: { label: 'Idle', color: 'gray' },
    disabled: { label: 'Disabled', color: 'gray' },
    'sync-required': { label: 'Recovering', color: 'yellow' },
    unknown: { label: 'Unknown', color: 'gray' }
}
const names = { xray: 'Xray', mieru: 'Mieru', naive: 'NaiveProxy' } as const

export const NodeProtocolHealth = ({
    nodeUuid,
    disabled
}: {
    nodeUuid: string
    disabled: boolean
}) => {
    const { data } = useQuery({
        queryKey: ['aexva-protocol-health', nodeUuid],
        queryFn: async () => {
            const result = await instance.get<{ response: Health | null }>(
                '/api/metadata/node/' + nodeUuid + '/aexva-protocol-health'
            )
            return result.data.response
        },
        refetchInterval: 10000,
        retry: false,
        enabled: !disabled
    })
    return (
        <Stack gap="xs">
            <Text size="sm" fw={600}>
                Protocol health
            </Text>
            <Group gap="xs">
                {(Object.keys(names) as (keyof typeof names)[]).map((key) => {
                    const state = disabled ? 'disabled' : (data?.[key] ?? 'unknown')
                    const item = labels[state] ?? labels.unknown
                    return (
                        <Tooltip key={key} label="Engine health, not an external connection test">
                            <Badge color={item.color} variant="light" size="lg">
                                {names[key]} · {item.label}
                            </Badge>
                        </Tooltip>
                    )
                })}
            </Group>
            {data && !disabled && (
                <Text size="xs" c="dimmed">
                    Last check: {new Date(data.checkedAt).toLocaleTimeString()}
                </Text>
            )}
        </Stack>
    )
}
