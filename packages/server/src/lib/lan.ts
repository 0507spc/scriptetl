/**
 * Network helpers for local development.
 *
 * Used to print the addresses a device on the same network can reach, which
 * matters when the app is opened on a phone or tablet rather than on the
 * machine running the dev server.
 */

import { networkInterfaces } from 'node:os'

/**
 * Interfaces that are never the way in from another device.
 *
 * Container bridges, virtual machines and peer-to-peer interfaces all get
 * their own address, and listing them is just noise.
 */
const VIRTUAL_INTERFACE =
  /^(docker|br-|veth|virbr|bridge|vmnet|vboxnet|utun|tun|tap|llw|awdl|zt|wg|lo$)/i

export interface LanAddress {
  address: string
  interface: string
}

/** Every non-internal IPv4 address on a real network interface. */
export function lanAddresses(): LanAddress[] {
  const found: LanAddress[] = []

  for (const [name, entries] of Object.entries(networkInterfaces())) {
    if (VIRTUAL_INTERFACE.test(name)) continue

    for (const entry of entries ?? []) {
      if (entry.family !== 'IPv4' || entry.internal) continue
      found.push({ address: entry.address, interface: name })
    }
  }

  return found
}

/**
 * The URLs a device on the same network can open.
 *
 * Physical interfaces come first — `en0` on a Mac is usually Wi-Fi — and the
 * list is capped so the output stays readable.
 */
export function lanUrls(port: number, path = ''): string[] {
  const addresses = lanAddresses()
    .sort((a, b) => Number(b.interface.startsWith('en')) - Number(a.interface.startsWith('en')))
    .slice(0, 4)

  return addresses.map((entry) => `http://${entry.address}:${port}${path}`)
}
