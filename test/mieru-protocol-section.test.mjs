import assert from 'node:assert/strict'
import test from 'node:test'
import { getMieruSettings, getMieruEndpoint } from '../src/widgets/dashboard/nodes/node-details-card/node-mieru-settings.ts'

test('existing DEV metadata exposes TCP/18443 without adding a fake Xray inbound', () => {
    const config = getMieruSettings({ aexva: { mieru: { enabled: true, port: 18443, protocol: 'TCP' } } })
    assert.equal(config.enabled, true)
    assert.equal(config.protocol, 'TCP')
    assert.equal(getMieruEndpoint(config, 'dev.example.com'), 'dev.example.com:18443')
})

test('custom address and UDP use the stored value', () => {
    const config = getMieruSettings({ aexva: { mieru: { enabled: true, port: 8443, protocol: 'UDP', address: '2001:db8::1' } } })
    assert.equal(config.protocol, 'UDP')
    assert.equal(getMieruEndpoint(config, 'unused.example.com'), '[2001:db8::1]:8443')
})

test('absent, disabled, or invalid configuration is not presented as an enabled endpoint', () => {
    assert.equal(getMieruEndpoint(getMieruSettings({}), 'node.example.com'), null)
    for (const port of [0, -1, 65536, 3.5, '18443']) {
        assert.equal(getMieruEndpoint(getMieruSettings({ aexva: { mieru: { enabled: true, port } } }), 'node.example.com'), null)
    }
    assert.equal(getMieruEndpoint(getMieruSettings({ aexva: { mieru: { enabled: false, port: 18443 } } }), 'node.example.com'), null)
})
