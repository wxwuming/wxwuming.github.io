/** 浏览器事件目标判断：供键盘快捷键复用，避免打断用户正在编辑的内容。 */

/**
 * 判断当前事件是否来自文本编辑或选择控件。
 * @param target 浏览器事件的原始目标。
 * @returns 输入框、文本框、选择框或可编辑内容返回 true。
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && (target.matches('input, textarea, select') || target.isContentEditable)
}
