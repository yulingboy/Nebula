/** 常用 DTO 校验文案，保持所有字段的提示风格一致。 */
export const vmsg = {
  requiredText: (label: string) => `${label}不能为空，且必须是文本`,
  text: (label: string) => `${label}必须是文本`,
  email: (label: string) => `${label}格式不正确，请输入有效邮箱`,
  url: (label: string) => `${label}必须是有效的 http 或 https 地址`,
  uuid: (label: string) => `${label}必须是有效的 UUID`,
  boolean: (label: string) => `${label}必须是 true 或 false`,
  array: (label: string) => `${label}必须是数组`,
  object: (label: string) => `${label}必须是对象`,
  int: (label: string) => `${label}必须是整数`,
  min: (label: string, min: number) => `${label}不能小于 ${min}`,
  max: (label: string, max: number) => `${label}不能大于 ${max}`,
  length: (label: string, min: number, max: number) => `${label}长度需为 ${min}–${max} 个字符`,
  maxLength: (label: string, max: number) => `${label}最多 ${max} 个字符`,
  minLength: (label: string, min: number) => `${label}至少 ${min} 个字符`,
  arrayMaxSize: (label: string, max: number) => `${label}最多允许 ${max} 项`,
  arrayUnique: (label: string) => `${label}不能包含重复项`,
  oneOf: (label: string, values: readonly string[]) => `${label}只能是 ${values.join('、')} 之一`,
  eachOneOf: (label: string, values: readonly string[]) =>
    `${label}包含无效项，只能是 ${values.join('、')} 之一`,
  dateTime: (label: string) => `${label}必须是有效的日期时间`,
  nested: (label: string) => `${label}格式不正确`,
} as const;
