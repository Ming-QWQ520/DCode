/** Bilingual copy for the ZCode-style client surfaces. */

export interface ZcLocale {
  readonly zh: Record<string, string>
  readonly en: Record<string, string>
}

const copy: ZcLocale = {
  zh: {
    'zc.modelSelector.label': '选择模型',
    'zc.modelSelector.search': '搜索模型',
    'zc.modelSelector.empty': '没有匹配的模型',
    'zc.modelSelector.manage': '管理模型',
    'zc.modelSelector.vision': '视觉',
    'zc.modelSelector.effort': '思考强度',
    'zc.models.nav': '模型管理',
    'zc.models.intro': '管理模型提供商、API 密钥与默认模型；也可以从 models.dev 导入模型目录。',
    'zc.models.refresh': '刷新',
    'zc.models.import': '从 models.dev 导入',
    'zc.models.importing': '正在获取 models.dev…',
    'zc.models.importFailed': 'models.dev 目录获取失败',
    'zc.models.importDone': '已导入 {count} 个提供商模板',
    'zc.models.providers': '提供商',
    'zc.models.importedProviders': 'models.dev 目录',
    'zc.models.noProvider': '选择左侧的提供商查看详情',
    'zc.models.keyStored': 'API 密钥已保存',
    'zc.models.keyMissing': '未设置 API 密钥',
    'zc.models.keySet': '保存密钥',
    'zc.models.keyRemove': '移除密钥',
    'zc.models.keyPlaceholder': '输入 API 密钥',
    'zc.models.baseUrl': 'API 地址',
    'zc.models.models': '模型',
    'zc.models.noModels': '此提供商暂无可用模型',
    'zc.models.setDefault': '设为默认',
    'zc.models.isDefault': '当前默认',
    'zc.models.selecting': '正在切换…',
    'zc.models.selectFailed': '切换默认模型失败',
    'zc.models.context': '{label} 上下文',
    'zc.models.enabled': '可用',
    'zc.models.unavailable': '不可用',
    'zc.permission.title': '模式',
    'zc.permission.plan': '计划模式',
    'zc.permission.planBody': '仅规划与读取，先出计划再逐步确认。',
    'zc.permission.confirm': '变更前确认',
    'zc.permission.confirmBody': '工作区内自动执行，工作区外操作先询问。',
    'zc.permission.autonomous': '自主模式',
    'zc.permission.autonomousBody': '经同模型审查后自动执行，无需沙箱。',
    'zc.permission.fullAccess': '完全访问',
    'zc.permission.fullAccessBody': '授予 Agent 完全访问权限，不再确认。',
    'zc.permission.loading': '加载中',
    'zc.permission.unavailable': '权限模式当前不可用',
    'zc.permission.confirmTitle': '确认启用完全访问？',
    'zc.permission.confirmRisk': '启用后，任务可以直接读写文件、运行命令和访问网络，无需逐次确认。仅在你信任后续任务时启用。',
    'zc.permission.confirmAck': '我已了解风险，并愿意继续',
    'zc.permission.confirmEnable': '启用完全访问',
    'zc.permission.cancel': '取消',
    'zc.permission.saveFailed': '权限模式保存失败',
    'zc.brand.toggle': '收起/展开侧边栏',
    'zc.chrome.newSession': '新建对话',
    'zc.chrome.openSidebar': '打开侧边栏',
    'zc.chrome.minimize': '最小化窗口',
    'zc.chrome.maximize': '最大化窗口',
    'zc.chrome.close': '关闭窗口',
  },
  en: {
    'zc.modelSelector.label': 'Select model',
    'zc.modelSelector.search': 'Search models',
    'zc.modelSelector.empty': 'No matching models',
    'zc.modelSelector.manage': 'Manage models',
    'zc.modelSelector.vision': 'Vision',
    'zc.modelSelector.effort': 'Effort',
    'zc.models.nav': 'Models',
    'zc.models.intro': 'Manage model providers, API keys and the default model; import catalogs from models.dev.',
    'zc.models.refresh': 'Refresh',
    'zc.models.import': 'Import from models.dev',
    'zc.models.importing': 'Fetching models.dev…',
    'zc.models.importFailed': 'Failed to fetch the models.dev catalog',
    'zc.models.importDone': 'Imported {count} provider templates',
    'zc.models.providers': 'Providers',
    'zc.models.importedProviders': 'models.dev catalog',
    'zc.models.noProvider': 'Select a provider on the left',
    'zc.models.keyStored': 'API key stored',
    'zc.models.keyMissing': 'No API key stored',
    'zc.models.keySet': 'Save key',
    'zc.models.keyRemove': 'Remove key',
    'zc.models.keyPlaceholder': 'Enter the API key',
    'zc.models.baseUrl': 'API base URL',
    'zc.models.models': 'Models',
    'zc.models.noModels': 'No models available for this provider',
    'zc.models.setDefault': 'Set as default',
    'zc.models.isDefault': 'Default',
    'zc.models.selecting': 'Switching…',
    'zc.models.selectFailed': 'Failed to switch the default model',
    'zc.models.context': '{label} context',
    'zc.models.enabled': 'Ready',
    'zc.models.unavailable': 'Unavailable',
    'zc.permission.title': 'Mode',
    'zc.permission.plan': 'Plan mode',
    'zc.permission.planBody': 'Plan and read only; present a plan before each change.',
    'zc.permission.confirm': 'Confirm before changes',
    'zc.permission.confirmBody': 'Automatic inside the workspace; asks before anything else.',
    'zc.permission.autonomous': 'Autonomous',
    'zc.permission.autonomousBody': 'Runs without a sandbox after an experimental same-model review.',
    'zc.permission.fullAccess': 'Full access',
    'zc.permission.fullAccessBody': 'Grants the Agent full access without further confirmations.',
    'zc.permission.loading': 'Loading',
    'zc.permission.unavailable': 'Permission modes are unavailable right now',
    'zc.permission.confirmTitle': 'Enable Full access?',
    'zc.permission.confirmRisk': 'Full access lets tasks read and write files, run commands and reach the network without asking each time. Only enable it when you trust the upcoming work.',
    'zc.permission.confirmAck': 'I understand the risks and want to continue',
    'zc.permission.confirmEnable': 'Enable Full access',
    'zc.permission.cancel': 'Cancel',
    'zc.permission.saveFailed': 'Failed to save the permission mode',
    'zc.brand.toggle': 'Toggle sidebar',
    'zc.chrome.newSession': 'New session',
    'zc.chrome.openSidebar': 'Open sidebar',
    'zc.chrome.minimize': 'Minimize window',
    'zc.chrome.maximize': 'Maximize window',
    'zc.chrome.close': 'Close window',
  },
}

/** Resolve one key in the language the shell reports. */
export function zcTranslate(language: string): (key: string, params?: Record<string, string | number>) => string {
  const table = language.toLowerCase().startsWith('zh') ? copy.zh : copy.en
  return (key, params) => {
    const template = table[key] ?? copy.en[key] ?? key
    if (params === undefined) return template
    return template.replace(/\{(\w+)\}/gu, (_match, name: string) => String(params[name] ?? `{${name}}`))
  }
}

/** Register the namespace on a locale-capable context if one is passed; pure lookup otherwise. */
export const ZC_LOCALE_NAMESPACE = 'zcode'
export function zcLocaleTables(): Record<string, Record<string, string>> {
  return { zh: copy.zh, en: copy.en }
}
