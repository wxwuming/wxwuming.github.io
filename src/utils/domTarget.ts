/** 浏览器交互目标：复用可编辑控件判断与主要内容聚焦，供快捷键和跳转链接使用。 */

/**
 * 判断当前事件是否来自文本编辑或选择控件。
 * @param target 浏览器事件的原始目标。
 * @returns 输入框、文本框、选择框或可编辑内容返回 true。
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && (target.matches('input, textarea, select') || target.isContentEditable)
}

/** @returns 无返回值，将焦点和视口移到主要内容，避免修改应用的哈希路由。 */
export function focusMainContent(): void {
  const main = document.getElementById('main-content')
  if (!main) throw new Error('页面缺少主要内容容器。')
  main.focus({ preventScroll: true })
  main.scrollIntoView({ block: 'start' })
}
