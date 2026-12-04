import {
  SubscriptionPlan,
  SubscriptionStatus,
  ProposalStatus,
  ProposalSignatureStatus,
  PaymentMethod,
  SendMethod,
  CatalogItemType
} from './enums'

export {
  SubscriptionPlan,
  SubscriptionStatus,
  ProposalStatus,
  ProposalSignatureStatus,
  PaymentMethod,
  SendMethod,
  CatalogItemType
}

export interface BrandConfig {
  logoUrl?: string
  primaryColor: string
}

export interface ProfileDTO {
  _id: string
  userId: string
  name: string
  email: string
  avatar?: string
  brandConfig: BrandConfig
  address: {
    street: string
    number?: string
    neighborhood: string
    city: string
    state: string
    zip: string
  }
  company: {
    taxId: string
    legalName: string
    tradeName: string
  }
  contact: {
    phones: Array<{
      number: string
      isWhatsapp: boolean
    }>
    social: {
      instagram?: string
      youtube?: string
      facebook?: string
      twitter?: string
    }
  }
  creditsBalance: number
  creditsUsed: number
  subscriptionPlan: SubscriptionPlan
  stripeCustomerId?: string
  stripeSubscriptionId?: string
  subscriptionStatus?: SubscriptionStatus | null
  subscriptionEndsAt?: string | null
  cancelAtPeriodEnd?: boolean
  stripePriceId?: string | null
  defaultValidityDays: number
  defaultAcceptCreditCard?: boolean
  defaultInstallments: number
  defaultCashDiscount: number
  defaultContractTemplate: string
  defaultTermsAndConditions: string
  onboardingCompletedTours?: string[]
  onboardingWelcomeSeen?: boolean
  setupWizardCompleted?: boolean,
  setupWizardSkippedAt?: Date,
  googleIntegration?: {
    email?: string
    // Tokens do Google NUNCA vêm para o front (ver server/utils/profile-dto.ts).
    // `connected` indica apenas que há um refreshToken válido no servidor.
    connected?: boolean
    expiryDate?: number
    driveFolderId?: string
    driveProposalsFolderId?: string
    driveReportsFolderId?: string
    grantedScopes?: string[]
  }
}

export interface CatalogItemDTO {
  _id: string
  profileId: string
  name: string
  description: string
  price: number
  type: CatalogItemType
  unit: string
  sku?: string
  imageUrl?: string
  icon?: string
  aiAssisted?: boolean
}

export type ServiceDTO = CatalogItemDTO

export interface ProposalItemDTO {
  _id?: string
  catalogItemId?: string
  name: string
  description: string
  price: number
  quantity: number
}

export interface ProposalDTO {
  _id: string
  profileId: any
  title: string
  code?: string
  sequenceNumber?: number
  token?: string
  slug: string
  status: ProposalStatus
  sendMethod?: SendMethod
  client: {
    name: string
    email: string
    phone?: string
  }
  items: ProposalItemDTO[]
  upsellItems?: ProposalItemDTO[]
  totals: {
    subtotal: number
    additional?: number
    discount: number
    final: number
  }
  paymentConfig: {
    method: PaymentMethod
    acceptCreditCard?: boolean
    installments: number
    cashDiscount: number
  }
  contractText: string
  termsAndConditions: string
  expiresAt: string | Date
  executionDate?: string | Date | null
  createdAt: string
  updatedAt: string
  signature?: {
    provider?: string
    documentId?: string
    status?: 'pending' | 'signed' | 'rejected'
    signingUrl?: string
    signedAt?: string | Date
    signedFileUrl?: string
    rejectionReason?: string
    requestedAt?: string | Date
  }
}

export interface ClientDTO {
  _id: string
  profileId: string
  name: string
  taxId?: string
  email: string
  phone: string
  isWhatsapp: boolean
  address: {
    street: string
    number?: string
    neighborhood: string
    city: string
    state: string
    zip: string
  }
  notes?: string
  createdAt?: string
  updatedAt?: string
}
