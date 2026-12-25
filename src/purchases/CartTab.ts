import { DOMCacheGetOrSet } from '../Cache/DOM'
import { initializePCoinCache } from '../PseudoCoinUpgrades'
import { changeSubTab, getActiveSubTab, Tabs } from '../Tabs'
import { assert, createDeferredPromise, type DeferredPromise, memoize, retry } from '../Utility'
import { setEmptyProductMap } from './CartUtil'
import { clearCheckoutTab, toggleCheckoutTab } from './CheckoutTab'
import { clearConsumablesTab, toggleConsumablesTab } from './ConsumablesTab'
import { clearProductPage, toggleProductPage } from './ProductSubtab'
import { clearSubscriptionPage, toggleSubscriptionPage } from './SubscriptionsSubtab'
import {
  clearUpgradeSubtab,
  refreshUpgradeSubtab,
  toggleUpgradeSubtab,
  updatePseudoCoins,
  type UpgradesResponse
} from './UpgradesSubtab'

interface BaseProduct {
  name: string
  id: string
  price: number
  coins: number
  description: string
  features: string[]
}

export interface SubscriptionProduct extends BaseProduct {
  subscription: true
  quarkBonus: number
  tier: number
}

export interface RegularProduct extends BaseProduct {
  subscription: false
}

export type Product = SubscriptionProduct | RegularProduct

export const products: Product[] = []
export let coinProducts: RegularProduct[] = []
export let subscriptionProducts: SubscriptionProduct[] = []
export let upgradeResponse: UpgradesResponse

const cartSubTabs = {
  Coins: 0,
  Subscriptions: 1,
  Upgrades: 2,
  Consumables: 3,
  Checkout: 4
} as const

const tab = document.getElementById('pseudoCoins')!

function* yieldQuerySelectorAll (selector: string) {
  const elements = tab.querySelectorAll(selector)

  for (let i = 0; i < elements.length; i++) {
    yield [i, elements.item(i)] as const
  }
}

export class CartTab {
  static #productsFetch: DeferredPromise<undefined> | undefined
  static #upgradesFetch: DeferredPromise<UpgradesResponse> | undefined

  constructor () {
    this.#updateSubtabs()
  }

  static fetchProducts () {
    if (CartTab.#productsFetch) {
      return CartTab.#productsFetch.promise
    }

    const productsFetch = createDeferredPromise<undefined>()
    CartTab.#productsFetch = productsFetch

    const url = 'https://synergism.cc/stripe/products'

    // TODO: move this fetch to the products page.
    fetch(url)
      .then((response) => response.json())
      .then((productsList: Product[]) => {
        products.push(...productsList)
        setEmptyProductMap(productsList)
        coinProducts = products.filter((product): product is RegularProduct => !product.subscription)
        subscriptionProducts = products.filter((product): product is SubscriptionProduct => product.subscription)

        // The Subscriptions do not naturally sort themselves by price
        subscriptionProducts.sort((a, b) => a.price - b.price)
        productsFetch.resolve(undefined)
      })
      .catch((e: Error) => {
        CartTab.#productsFetch = undefined
        productsFetch.reject(e)
      })

    return productsFetch.promise
  }

  static get upgradesFetch () {
    return CartTab.#upgradesFetch?.promise
  }

  static fetchUpgrades () {
    if (CartTab.#upgradesFetch) {
      return CartTab.#upgradesFetch.promise
    }

    const upgradesFetch = createDeferredPromise<UpgradesResponse>()
    CartTab.#upgradesFetch = upgradesFetch

    const url = 'https://synergism.cc/stripe/upgrades'

    // TODO: move this fetch to the products page.
    retry(5, async () => {
      const response = await fetch(url)
      assert(response.ok, `received status ${response.status}`) // internal server error
      return response
    }, { backoff: 'exponential', maxDelay: 30_000 })
      .then((response) => response.json())
      .then((upgrades: UpgradesResponse) => {
        if (CartTab.#upgradesFetch !== upgradesFetch) {
          CartTab.fetchUpgrades().then(upgradesFetch.resolve, upgradesFetch.reject)
          return
        }

        upgradeResponse = upgrades
        initializePCoinCache(upgrades.playerUpgrades)
        refreshUpgradeSubtab()
        upgradesFetch.resolve(upgrades)
      })
      .catch((err: Error) => {
        if (CartTab.#upgradesFetch !== upgradesFetch) {
          CartTab.fetchUpgrades().then(upgradesFetch.resolve, upgradesFetch.reject)
          return
        }

        CartTab.#upgradesFetch = undefined
        upgradesFetch.reject(err)
      })

    return upgradesFetch.promise
  }

  static refreshUpgrades () {
    CartTab.#upgradesFetch = undefined
    return CartTab.fetchUpgrades()
  }

  #updateSubtabs () {
    for (const [index, element] of yieldQuerySelectorAll('.subtabSwitcher [id^="cartSubTab"]')) {
      if (getActiveSubTab() === index) {
        element.classList.add('active-subtab')
        element.setAttribute('aria-current', 'true')
      } else {
        element.classList.remove('active-subtab')
        element.setAttribute('aria-current', 'false')
      }
    }

    clearProductPage()
    clearSubscriptionPage()
    clearUpgradeSubtab()
    clearCheckoutTab()
    clearConsumablesTab()

    switch (getActiveSubTab()) {
      case cartSubTabs.Coins:
        CartTab.fetchProducts().then(() => {
          if (getActiveSubTab() === cartSubTabs.Coins) {
            toggleProductPage()
          }
        })
        break
      case cartSubTabs.Subscriptions:
        CartTab.fetchProducts().then(() => {
          if (getActiveSubTab() === cartSubTabs.Subscriptions) {
            toggleSubscriptionPage()
          }
        })
        break
      case cartSubTabs.Upgrades:
        CartTab.fetchUpgrades().then(() => {
          if (getActiveSubTab() === cartSubTabs.Upgrades) {
            toggleUpgradeSubtab()
          }
        })
        break
      case cartSubTabs.Consumables:
        toggleConsumablesTab()
        break
      case cartSubTabs.Checkout:
        CartTab.fetchProducts().then(() => {
          if (getActiveSubTab() === cartSubTabs.Checkout) {
            toggleCheckoutTab()
          }
        })
        break
    }
  }
}

const onInit = memoize(() => {
  const refreshBalance = DOMCacheGetOrSet('refreshPseudoCoinBalance') as HTMLButtonElement
  refreshBalance.addEventListener('click', async () => {
    refreshBalance.disabled = true
    await updatePseudoCoins().catch(console.error)
    refreshBalance.disabled = false
  })

  CartTab.fetchProducts()
  updatePseudoCoins().catch(console.error)

  changeSubTab(Tabs.Purchase, { page: 0 })
})

export const initializeCart = () => {
  onInit()

  // TODO(@KhafraDev):
  // eslint-disable-next-line no-new
  new CartTab()
}
