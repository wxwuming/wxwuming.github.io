/** 工具箱路由：工具导航、旧书签迁移、滚动连续性与页面元信息同步。 */
import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import ToolsView from './views/ToolsView.vue'
import { allTools, isToolId } from './data/tools'
import { legacyScanTransferPath } from './utils/scanTransferRedirect'
import { MetaAttribute, SITE_DESCRIPTION, SITE_TITLE } from './constants/site'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { title: SITE_TITLE, description: SITE_DESCRIPTION } },
    { path: '/tools', name: 'tools', component: ToolsView, meta: { title: '网页工具箱 · Wuming Tools', description: SITE_DESCRIPTION } },
  ],
  /**
   * 恢复历史滚动位置，工具查询切换保留当前视口。
   * @param to 即将进入的路由。
   * @param from 离开的路由。
   * @param savedPosition 浏览器前进后退保存的位置。
   * @returns 历史位置、页面顶部，或 false 表示保持原位置。
   */
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return to.path === from.path ? false : { top: 0 }
  },
})

// 扫码即传已独立为同级子项目，旧工具箱链接及其配对参数统一迁移过去
router.beforeEach(
  /** @param to 即将进入的路由。 @returns 旧快传链接返回 false，其他路由正常继续。 */
  (to) => {
    if (to.name === 'tools' && to.query.tool === 'scan-transfer') {
      window.location.replace(legacyScanTransferPath(to.query))
      return false
    }
  })

/**
 * 创建或更新当前页面的元信息标签。
 * @param selector 定位目标标签的 CSS 选择器。
 * @param attribute 用于识别元信息的合法属性。
 * @param key 元信息的名称或分享字段。
 * @param content 页面需要展示的实际内容。
 * @returns 无返回值，同步文档头部。
 */
function setMeta(selector: string, attribute: MetaAttribute, key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(selector)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.content = content
}

router.afterEach(
  /** @param to 已完成导航的路由。 @returns 无返回值，同步标题与分享说明。 */
  (to) => {
    const tool = to.name === 'tools' && isToolId(to.query.tool)
      ? allTools.find(
        /** @param item 当前目录工具。 @returns 是否匹配路由中的工具标识。 */
        (item) => item.id === to.query.tool)
      : undefined

    const title = tool
      ? `${tool.label} · Wuming Tools`
      : typeof to.meta.title === 'string' ? to.meta.title : SITE_TITLE
    const description = tool
      ? `${tool.label}：${tool.description}。无需安装软件，直接在浏览器中使用。`
      : typeof to.meta.description === 'string' ? to.meta.description : SITE_DESCRIPTION

    document.title = title
    setMeta('meta[name="description"]', MetaAttribute.Name, 'description', description)
    setMeta('meta[property="og:title"]', MetaAttribute.Property, 'og:title', title)
    setMeta('meta[property="og:description"]', MetaAttribute.Property, 'og:description', description)
  })

export default router
