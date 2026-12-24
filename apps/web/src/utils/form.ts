import type { FormErrors } from '@mantine/form';

// 仅在校验失败时移动焦点，跳过已隐藏或禁用的字段。
export function focusFirstError(getInputNode: (field: string) => HTMLElement | null) {
  return (errors: FormErrors) => {
    for (const field of Object.keys(errors)) {
      const input = getInputNode(field);
      if (input && !input.matches(':disabled') && input.getClientRects().length) {
        input.focus();
        if (document.activeElement === input) return;
      }
    }
  };
}
