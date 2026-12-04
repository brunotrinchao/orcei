import { processVariables } from './variables'
import sanitizeHtml from 'sanitize-html'

const sanitizeOptions = {
  allowedTags: [
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'p', 'a', 'ul', 'ol',
    'nl', 'li', 'ins', 'del', 'strong', 'em', 'strike', 'code', 'hr', 'br', 'div',
    'table', 'thead', 'caption', 'tbody', 'tr', 'th', 'td', 'pre', 'span'
  ],
  allowedAttributes: {
    a: [ 'href', 'name', 'target' ],
    span: [ 'style', 'class' ],
    p: [ 'style', 'class' ],
    div: [ 'style', 'class' ],
    table: [ 'style', 'class' ],
    tr: [ 'style', 'class' ],
    td: [ 'style', 'class' ]
  },
  allowedStyles: {
    '*': {
      'text-align': [ /^left$/, /^right$/, /^center$/, /^justify$/ ],
      'color': [ /^#(?:[0-9a-fA-F]{3}){1,2}$/, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/ ],
      'background-color': [ /^#(?:[0-9a-fA-F]{3}){1,2}$/, /^rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)$/ ],
      'font-size': [ /^\d+(?:px|em|rem|%)$/ ],
      'font-weight': [ /^bold$/, /^normal$/, /^\d+$/ ],
      'padding-left': [ /^\d+(?:px|em|rem|%)$/ ]
    }
  }
}

/**
 * Converte uma URL de imagem remota para um data URI base64.
 * Necessário porque o Puppeteer bloqueia carregamento de URLs externas
 * nos templates de headerTemplate/footerTemplate.
 * Com timeout (10s) e teto de 5 MB — antes, um `fetch` sem timeout podia
 * travar a geração do PDF indefinidamente.
 */
const FETCH_IMAGE_TIMEOUT_MS = 10_000
const FETCH_IMAGE_MAX_BYTES = 5 * 1024 * 1024

async function fetchImageAsBase64(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_IMAGE_TIMEOUT_MS) })
    if (!response.ok) return null
    const arrayBuffer = await response.arrayBuffer()
    if (arrayBuffer.byteLength > FETCH_IMAGE_MAX_BYTES) return null
    const buffer = Buffer.from(arrayBuffer)
    const contentType = response.headers.get('content-type') || 'image/png'
    return `data:${contentType};base64,${buffer.toString('base64')}`
  } catch {
    return null
  }
}

/**
 * Gerenciamento do ciclo de vida do Chromium para geração de PDF.
 *
 * ANTES: cada gerador (`generateProposalPdfBuffer`, `generatePdfFromHtml`,
 * `generateReportPdfBuffer`) tinha seu próprio bloco de `launch` e chamava
 * `browser.close()` só no caminho feliz — qualquer erro em `setContent()` /
 * `page.pdf()` vazava processo e memória no serverless, sem timeout e sem
 * limite de concorrência.
 *
 * AGORA: `withBrowser()` centraliza o launch, garante o `close()` em
 * `finally` e limita a 2 browsers simultâneos (fila simples). Timeout de
 * página: 60s.
 */
const PDF_PAGE_TIMEOUT_MS = 60_000
const MAX_CONCURRENT_PDF_BROWSERS = 2

let activePdfBrowsers = 0
const pdfBrowserWaiters: Array<() => void> = []

async function acquirePdfBrowserSlot(): Promise<void> {
  if (activePdfBrowsers < MAX_CONCURRENT_PDF_BROWSERS) {
    activePdfBrowsers++
    return
  }
  await new Promise<void>((resolve) => pdfBrowserWaiters.push(resolve))
  activePdfBrowsers++
}

function releasePdfBrowserSlot(): void {
  activePdfBrowsers = Math.max(0, activePdfBrowsers - 1)
  const next = pdfBrowserWaiters.shift()
  if (next) next()
}

async function launchPdfBrowser(): Promise<any> {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL

  if (isProd) {
    const puppeteerCore = await import('puppeteer-core').then(m => m.default || m)
    const chromium = await import('@sparticuz/chromium').then(m => m.default || m)

    return await puppeteerCore.launch({
      args: chromium.args,
      defaultViewport: chromium.defaultViewport,
      executablePath: await chromium.executablePath(),
      headless: chromium.headless,
    })
  }

  const puppeteer = await import('puppeteer').then(m => m.default || m)
  return await puppeteer.launch({ headless: true, args: ['--no-sandbox'] })
}

async function withBrowser<T>(fn: (browser: any) => Promise<T>): Promise<T> {
  await acquirePdfBrowserSlot()
  const browser = await launchPdfBrowser()
  try {
    return await fn(browser)
  } finally {
    try {
      await browser.close()
    } catch {
      // Fechamento é best-effort: o erro original (se houver) prevalece.
    }
    releasePdfBrowserSlot()
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let cleanHex = (hex || '#3B82F6').replace('#', '')
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map(c => c + c).join('')
  }
  const num = parseInt(cleanHex, 16) || 0x3b82f6
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  }
}

export function getBrandPalette(primaryHex?: string) {
  const hex = primaryHex || '#3B82F6'
  const { r, g, b } = hexToRgb(hex)
  
  // Escuro (títulos e destaques principais)
  const darkR = Math.round(r * 0.50)
  const darkG = Math.round(g * 0.50)
  const darkB = Math.round(b * 0.50)
  const primaryDark = `rgb(${darkR}, ${darkG}, ${darkB})`

  // Fundo suave e bordas derivadas
  const primaryLightBg = `rgba(${r}, ${g}, ${b}, 0.05)`
  const headerBg = `rgba(${r}, ${g}, ${b}, 0.09)`
  const primaryBorder = `rgba(${r}, ${g}, ${b}, 0.22)`

  return {
    primary: hex,
    primaryDark,
    primaryLightBg,
    primaryBorder,
    headerBg
  }
}

export async function buildPdfHeaderHtml(profile: any, appName: string = 'ORCEI'): Promise<string> {
  const primaryColor = profile?.brandConfig?.primaryColor || '#3B82F6'
  const palette = getBrandPalette(primaryColor)
  const logoUrl = profile?.brandConfig?.logoUrl || process.env.APP_DOCUMENT_LOGO
  let logoContent: string

  if (logoUrl) {
    const dataUri = await fetchImageAsBase64(logoUrl)
    logoContent = dataUri
      ? `<img src="${dataUri}" style="max-height: 42px; width: auto; object-fit: contain;">`
      : `<span style="font-size: 18px; font-weight: 900; color: ${palette.primary}; letter-spacing: -0.025em;">${appName.toUpperCase()}</span>`
  } else {
    logoContent = `<span style="font-size: 18px; font-weight: 900; color: ${palette.primary}; letter-spacing: -0.025em;">${appName.toUpperCase()}</span>`
  }

  const companyName = profile?.company?.tradeName || profile?.company?.legalName || profile?.name || appName
  const email = profile?.email || ''
  
  const addressParts: string[] = []
  if (profile?.address?.street) {
    addressParts.push(`${profile.address.street}${profile.address.number ? `, ${profile.address.number}` : ''}`)
  }
  if (profile?.address?.neighborhood) addressParts.push(profile.address.neighborhood)
  if (profile?.address?.city || profile?.address?.state) {
    addressParts.push(`${profile.address.city || ''}/${profile.address.state || ''}`)
  }
  if (profile?.address?.zip) addressParts.push(`CEP: ${profile.address.zip}`)
  const addressStr = addressParts.join(' - ')

  const taxIdStr = profile?.company?.taxId ? `CNPJ/CPF: ${profile.company.taxId}` : ''

  return `
    <style>
      html { -webkit-print-color-adjust: exact; }
      .pdf-header-container {
        width: 100%;
        margin: 0 40px;
        padding-bottom: 10px;
        border-bottom: 2px solid ${palette.primary};
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .pdf-header-info {
        text-align: right;
        font-size: 9px;
        color: #4B5563;
        line-height: 1.3;
      }
      .pdf-header-title {
        font-weight: 800;
        font-size: 11px;
        color: #111827;
      }
    </style>
    <div class="pdf-header-container">
      <div>${logoContent}</div>
      <div class="pdf-header-info">
        <div class="pdf-header-title">${companyName}</div>
        <div>${email} ${taxIdStr ? `· ${taxIdStr}` : ''}</div>
        ${addressStr ? `<div>${addressStr}</div>` : ''}
      </div>
    </div>
  `
}

export async function buildPdfFooterHtml(profile: any, appName: string = 'ORCEI'): Promise<string> {
  const primaryColor = profile?.brandConfig?.primaryColor || '#3B82F6'
  const palette = getBrandPalette(primaryColor)
  const logoUrl = profile?.brandConfig?.logoUrl || process.env.APP_DOCUMENT_LOGO

  let logoHtml: string
  if (logoUrl) {
    const dataUri = await fetchImageAsBase64(logoUrl)
    logoHtml = dataUri
      ? `<img src="${dataUri}" style="height: 14px; width: auto; vertical-align: middle; margin-right: 6px; object-fit: contain;">`
      : `<strong style="color: ${palette.primary}; margin-right: 6px; font-size: 9px;">${appName.toUpperCase()}</strong>`
  } else {
    logoHtml = `<strong style="color: ${palette.primary}; margin-right: 6px; font-size: 9px;">${appName.toUpperCase()}</strong>`
  }

  const social = profile?.contact?.social || {}
  const socialParts: string[] = []
  if (social.instagram) socialParts.push(`Instagram: ${social.instagram}`)
  if (social.facebook) socialParts.push(`Facebook: ${social.facebook}`)
  if (social.twitter) socialParts.push(`X: ${social.twitter}`)
  if (social.youtube) socialParts.push(`YouTube: ${social.youtube}`)
  const socialStr = socialParts.join(' · ')

  const phones = profile?.contact?.phones || []
  const phoneNumbers = phones.map((p: any) => p.number).filter(Boolean)
  const phoneStr = phoneNumbers.length ? `Tel: ${phoneNumbers.join(', ')}` : ''

  const contactItems = [socialStr, phoneStr].filter(Boolean).join(' · ')
  const line1Content = contactItems ? `${logoHtml} ${contactItems}` : logoHtml

  return `
    <style>
      html { -webkit-print-color-adjust: exact; }
      .pdf-footer-container {
        width: 100%;
        margin: 0 40px;
        padding-top: 6px;
        border-top: 1px solid #E5E7EB;
        font-family: system-ui, -apple-system, sans-serif;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
      }
      .pdf-footer-line1 {
        font-size: 8px;
        color: #374151;
        font-weight: 600;
        display: flex;
        align-items: center;
        justify-content: center;
        white-space: nowrap;
      }
      .pdf-footer-line2 {
        font-size: 7.5px;
        font-weight: 900;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: #9CA3AF;
      }
    </style>
    <div class="pdf-footer-container">
      <div class="pdf-footer-line1">${line1Content}</div>
      <div class="pdf-footer-line2">Powered by Orcei Fácil · orceifacil.com.br</div>
    </div>
  `
}

export async function generateProposalPdfBuffer(proposal: any, profile: any, appName: string = 'ORCEI') {
  const htmlContent = generateProposalHtml(proposal, profile, appName)
  const [headerTemplate, footerTemplate] = await Promise.all([
    buildPdfHeaderHtml(profile, appName),
    buildPdfFooterHtml(profile, appName)
  ])

  return await withBrowser(async (browser) => {
    const page = await browser.newPage()
    page.setDefaultTimeout(PDF_PAGE_TIMEOUT_MS)
    await page.setContent(htmlContent, { timeout: PDF_PAGE_TIMEOUT_MS })
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate,
      footerTemplate,
      margin: { top: '120px', bottom: '80px', left: '40px', right: '40px' }
    })
  })
}

export async function generatePdfFromHtml(htmlContent: string): Promise<Buffer> {
  const pdf = await withBrowser(async (browser) => {
    const page = await browser.newPage()
    page.setDefaultTimeout(PDF_PAGE_TIMEOUT_MS)
    await page.setContent(htmlContent, { timeout: PDF_PAGE_TIMEOUT_MS })
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '40px', bottom: '40px', left: '40px', right: '40px' }
    })
  })
  return pdf as Buffer
}

export function generateProposalHtml(proposal: any, profile: any, appName: string = 'ORCEI') {
  const primaryColor = profile?.brandConfig?.primaryColor || '#3B82F6'
  const palette = getBrandPalette(primaryColor)

  // Processar variáveis e sanitizar contra injeção de script
  const contractHtml = sanitizeHtml(processVariables(proposal.contractText || '', proposal, profile), sanitizeOptions)
  const termsHtml = sanitizeHtml(processVariables(proposal.termsAndConditions || '', proposal, profile), sanitizeOptions)

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: sans-serif; padding: 10px 0; color: #333; line-height: 1.6; font-size: 13px; }
        .title { font-size: 26px; font-weight: 900; margin-bottom: 10px; color: ${palette.primaryDark}; }
        .client-info { background: ${palette.primaryLightBg}; border: 1px solid ${palette.primaryBorder}; border-left: 4px solid ${palette.primary}; padding: 16px; border-radius: 8px; margin-bottom: 25px; }
        .section-title { font-size: 16px; font-weight: bold; border-bottom: 2px solid ${palette.primaryBorder}; padding-bottom: 5px; margin-top: 25px; margin-bottom: 15px; color: ${palette.primaryDark}; text-transform: uppercase; tracking: 0.05em; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 25px; }
        th { text-align: left; background: ${palette.headerBg}; padding: 10px 12px; border-bottom: 2px solid ${palette.primaryBorder}; font-size: 11px; text-transform: uppercase; color: ${palette.primaryDark}; }
        td { padding: 10px 12px; border-bottom: 1px solid #E2E8F0; }
        .total-box { background: ${palette.primaryLightBg}; border: 1px solid ${palette.primaryBorder}; padding: 16px 20px; border-radius: 8px; text-align: right; margin-top: 25px; border-left: 5px solid ${palette.primary}; }
        .total-label { font-size: 12px; color: ${palette.primaryDark}; font-weight: bold; text-transform: uppercase; }
        .total-value { font-size: 22px; font-weight: 900; color: ${palette.primaryDark}; }
        .page-break { page-break-before: always; break-before: page; margin-top: 0; }
        .contract, .terms { margin-top: 20px; }
        .contract h2, .terms h2 { color: ${palette.primaryDark}; margin-top: 15px; font-size: 18px; }
        .prose p { margin-bottom: 12px; }
      </style>
    </head>
    <body>
      <div class="title">Orçamento Comercial</div>
      
      <div class="client-info">
        <div style="display: flex; justify-content: space-between;">
          <div>
            <strong>Para:</strong> ${proposal.client.name}<br>
            <strong>E-mail:</strong> ${proposal.client.email}<br>
            ${proposal.client.phone ? `<strong>Telefone:</strong> ${proposal.client.phone}` : ''}
          </div>
          <div style="text-align: right; font-size: 11px; color: #64748B;">
            <strong>Código:</strong> ${proposal.code}<br>
            <strong>Data:</strong> ${new Date(proposal.createdAt).toLocaleDateString('pt-BR')}<br>
            ${proposal.executionDate ? `<strong>Data de Execução:</strong> ${new Date(proposal.executionDate).toLocaleDateString('pt-BR')}` : ''}
          </div>
        </div>
      </div>

      <div class="section-title">Serviços Detalhados</div>
      <table>
        <thead>
          <tr>
            <th>Serviço</th>
            <th style="width: 50px; text-align: center;">Qtd</th>
            <th style="width: 110px; text-align: right;">Preço Unit.</th>
            <th style="width: 110px; text-align: right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${proposal.items.map((item: any) => `
            <tr>
              <td>
                <div style="font-weight: bold; color: #1E293B;">${item.name}</div>
                ${item.description ? `<div style="font-size: 11px; color: #64748B; margin-top: 2px;">${item.description}</div>` : ''}
              </td>
              <td style="text-align: center;">${item.quantity}</td>
              <td style="text-align: right;">R$ ${item.price?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
              <td style="text-align: right; font-weight: bold;">R$ ${(item.price * item.quantity).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="total-box">
        <div class="total-label">Valor Total (${proposal.paymentConfig?.method === 'cash' ? 'À Vista' : `Parcelado em ${proposal.paymentConfig?.installments || 1}x`})</div>
        <div class="total-value">R$ ${proposal.totals.final.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
        ${proposal.paymentConfig?.method === 'cash' && proposal.paymentConfig.cashDiscount > 0 ? `
          <div style="font-size: 11px; color: #059669; font-weight: bold; margin-top: 4px;">
            Desconto de ${proposal.paymentConfig.cashDiscount}% aplicado para pagamento à vista
          </div>
        ` : ''}
        ${proposal.paymentConfig?.method === 'credit_card' && (proposal.paymentConfig.installments || 1) > 1 ? `
          <div style="font-size: 11px; color: #64748B; margin-top: 4px;">
            ${proposal.paymentConfig.installments}x de R$ ${(proposal.totals.final / proposal.paymentConfig.installments).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        ` : ''}
      </div>

      ${contractHtml ? `
        <div class="page-break"></div>
        <div class="contract prose">
          ${contractHtml.toLowerCase().includes('contrato') ? '' : '<div class="section-title">Contrato de Prestação de Serviços</div>'}
          ${contractHtml}
        </div>
      ` : ''}

      <div class="page-break"></div>

      <div class="terms prose">
        <div class="section-title">Termos e Condições</div>
        ${termsHtml}
      </div>
    </body>
    </html>
  `
}

function buildSocialLinksHtml(social: any) {
  if (!social) return ''
  const links: { label: string; url: string }[] = []
  if (social.instagram) links.push({ label: `Instagram: ${social.instagram}`, url: `https://instagram.com/${String(social.instagram).replace('@', '')}` })
  if (social.facebook) links.push({ label: `Facebook: ${social.facebook}`, url: `https://facebook.com/${String(social.facebook).replace('@', '')}` })
  if (social.twitter) links.push({ label: `X (Twitter): ${social.twitter}`, url: `https://x.com/${String(social.twitter).replace('@', '')}` })
  if (social.youtube) links.push({ label: `YouTube: ${social.youtube}`, url: `https://youtube.com/${String(social.youtube).replace('@', '')}` })

  if (!links.length) return ''

  return `
    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; text-align: center;">
      <div style="font-size: 10px; color: #999; letter-spacing: 0.1em; text-transform: uppercase; font-weight: bold; margin-bottom: 8px;">Redes Sociais</div>
      <div style="font-size: 11px; color: #3B82F6;">
        ${links.map(l => `<a href="${l.url}" style="color: #3B82F6; text-decoration: none; margin: 0 8px;">${l.label}</a>`).join(' · ')}
      </div>
    </div>
  `
}

import MarkdownIt from 'markdown-it'

export function buildReportFilename(startDate?: Date | string, endDate?: Date | string, reportId?: string) {
  const hash = String(reportId || Math.random().toString(36).substring(2, 10)).slice(-8)
  const formatDMY = (d: Date) => {
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const year = d.getFullYear()
    return `${day}-${month}-${year}`
  }

  let startStr = ''
  let endStr = ''

  if (startDate && endDate) {
    startStr = formatDMY(new Date(startDate))
    endStr = formatDMY(new Date(endDate))
  } else {
    const now = new Date()
    endStr = formatDMY(now)
    const thirtyDaysAgo = new Date(now)
    thirtyDaysAgo.setDate(now.getDate() - 30)
    startStr = formatDMY(thirtyDaysAgo)
  }

  return `relatorio-estrategico-${startStr}-A-${endStr}-${hash}.pdf`
}

export function generateReportHtml(report: any, profile: any, appName: string = 'ORCEI') {
  const primaryColor = profile?.brandConfig?.primaryColor || '#3B82F6'
  const palette = getBrandPalette(primaryColor)

  const md = new MarkdownIt({ html: true })
  const rawHtml = report.contentHtml || md.render(report.content || '')
  const contentHtml = sanitizeHtml(rawHtml, sanitizeOptions)

  const periodLabel = report.context?.period || 'Período Comercial Analisado'
  const createdDateStr = new Date(report.createdAt || Date.now()).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: sans-serif; padding: 10px 0; color: #333; line-height: 1.6; font-size: 13px; }
        .title { font-size: 24px; font-weight: 900; margin-bottom: 10px; color: ${palette.primaryDark}; }
        .info-card { background: ${palette.primaryLightBg}; border: 1px solid ${palette.primaryBorder}; border-left: 4px solid ${palette.primary}; padding: 16px; border-radius: 8px; margin-bottom: 25px; }
        .disclaimer { background: #FFFBEB; border: 1px solid #FCD34D; border-left: 4px solid #F59E0B; color: #92400E; padding: 12px 16px; border-radius: 8px; font-size: 11px; font-weight: 600; margin-bottom: 25px; }
        .content h1, .content h2, .content h3 { color: ${palette.primaryDark}; border-bottom: 2px solid ${palette.primaryBorder}; padding-bottom: 4px; margin-top: 25px; margin-bottom: 12px; }
        .content h2 { font-size: 16px; text-transform: uppercase; }
        .content h3 { font-size: 14px; }
        .content p { margin-bottom: 12px; text-align: justify; }
        .content ul, .content ol { margin-bottom: 15px; padding-left: 20px; }
        .content li { margin-bottom: 6px; }
        table { width: 100%; border-collapse: collapse; margin-top: 15px; margin-bottom: 20px; }
        th { text-align: left; background: ${palette.headerBg}; padding: 10px 12px; border-bottom: 2px solid ${palette.primaryBorder}; font-size: 11px; text-transform: uppercase; color: ${palette.primaryDark}; }
        td { padding: 10px 12px; border-bottom: 1px solid #E2E8F0; font-size: 12px; }
        blockquote { background: ${palette.primaryLightBg}; border-left: 3px solid ${palette.primary}; margin: 15px 0; padding: 10px 15px; font-style: italic; color: #4B5563; }
      </style>
    </head>
    <body>
      <div class="title">Relatório Estratégico IA</div>

      <div class="info-card">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <div>
            <strong>Emissor:</strong> ${profile?.name || 'Profissional'}<br>
            <strong>E-mail:</strong> ${profile?.email || ''}<br>
            <strong>Filtro / Escopo:</strong> ${periodLabel}
          </div>
          <div style="text-align: right; font-size: 11px; color: #64748B;">
            <strong>Gerado em:</strong> ${createdDateStr}<br>
            <strong>Sistema:</strong> ${appName} IA Copilot
          </div>
        </div>
      </div>

      <div class="disclaimer">
        ⚡ <strong>Aviso Importante:</strong> Este relatório é produzido por Inteligência Artificial com base nos dados comerciais do seu negócio. As análises e estimativas devem ser validadas antes de tomadas de decisão críticas.
      </div>

      <div class="content">
        ${contentHtml}
      </div>
    </body>
    </html>
  `
}

export async function generateReportPdfBuffer(report: any, profile: any, appName: string = 'ORCEI') {
  const htmlContent = generateReportHtml(report, profile, appName)
  const [headerTemplate, footerTemplate] = await Promise.all([
    buildPdfHeaderHtml(profile, appName),
    buildPdfFooterHtml(profile, appName)
  ])

  return await withBrowser(async (browser) => {
    const page = await browser.newPage()
    page.setDefaultTimeout(PDF_PAGE_TIMEOUT_MS)
    await page.setContent(htmlContent, { timeout: PDF_PAGE_TIMEOUT_MS })
    return await page.pdf({
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate,
      footerTemplate,
      margin: { top: '120px', bottom: '80px', left: '40px', right: '40px' }
    })
  })
}
