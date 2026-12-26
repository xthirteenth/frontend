import { Alert, Stack, Switch } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { instance } from '@shared/api'
import { usersQueryKeys } from '@shared/api/hooks'

export const NativeLinksSwitch = ({ userId }: { userId: number }) => {
    const queryClient = useQueryClient()
    const endpoint = '/api/metadata/user/' + userId + '/aexva-native-links'
    const queryKey = ['aexva-native-links', userId]
    const status = useQuery({
        queryKey,
        queryFn: async () => {
            const result = await instance.get<{ response: { enabled: boolean } }>(endpoint)
            return result.data.response.enabled
        }
    })
    const mutation = useMutation({
        mutationFn: async (enabled: boolean) => {
            const result = await instance.post<{ response: { enabled: boolean } }>(endpoint, {
                enabled
            })
            return result.data.response.enabled
        },
        onSuccess: async (enabled) => {
            queryClient.setQueryData(queryKey, enabled)
            await queryClient.invalidateQueries({ queryKey: usersQueryKeys._def })
            notifications.show({
                title: 'AEXVA',
                message: enabled ? 'Protocol links enabled' : 'Protocol links disabled',
                color: 'teal'
            })
        },
        onError: () =>
            notifications.show({
                title: 'AEXVA',
                message: 'Could not update protocol links',
                color: 'red'
            })
    })
    return (
        <Stack gap="xs">
            <Switch
                checked={status.data === true}
                disabled={status.isPending || status.isError || mutation.isPending}
                label="Allow individual protocol links / subscription page"
                description="VLESS, Mieru, NaiveProxy, Trojan, Shadowsocks and Hysteria2 when available. On: HTTPS subscription page and individual links. Off: AEXVA only. HWID restrictions still apply."
                onChange={(event) => mutation.mutate(event.currentTarget.checked)}
            />
            {status.isError && <Alert color="red">Could not load protocol link settings.</Alert>}
        </Stack>
    )
}
