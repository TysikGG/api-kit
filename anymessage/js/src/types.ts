import type { AxiosInstance } from "axios";

/**
 * Configuration options for initializing the {@link AnyMessage} client.
 */
export interface AnyMessageClientOptions {
  /** AnyMessage API token (falls back to `ANYMESSAGE_TOKEN` or `ANYMESSAGE_API_TOKEN` env vars) */
  token?: string;
  /** Custom API base URL (defaults to `https://api.anymessage.shop`) */
  baseUrl?: string;
  /** Request timeout in milliseconds (defaults to `30000`) */
  timeoutMs?: number;
  /** Custom User-Agent header */
  userAgent?: string;
  /** Optional custom Axios instance */
  axios?: AxiosInstance;
}

/**
 * Standard API error response payload from AnyMessage.
 */
export interface AnyMessageErrorPayload {
  status: "error";
  value: string;
}

/**
 * Generic status response returned by action endpoints such as cancel or block-ratio toggles.
 */
export interface StatusResponse {
  status: "success";
  value?: string;
}

/**
 * Quantity information for a single domain on short-term email endpoints.
 */
export interface EmailDomainQuantity {
  count?: number;
  price?: number;
  [key: string]: unknown;
}

/**
 * Parameters for ordering a short-term email address.
 */
export interface OrderEmailParams {
  /** Target site domain, e.g. `"instagram.com"` */
  site: string;
  /** Mail domain or comma-separated list / aggregator words, e.g. `"gmx.com"` or `["mailcom", "gmx"]` */
  domain: string | string[];
  /** Optional regular expression to filter incoming messages */
  regex?: string;
  /** Optional subject filter for incoming messages */
  subject?: string;
}

/**
 * Response returned when ordering or reordering a short-term email.
 */
export interface EmailOrder {
  status: "success";
  /** Activation ID */
  id: string;
  /** Ordered email address */
  email: string;
}

/**
 * Parameters for retrieving a short-term email message.
 */
export interface GetMessageParams {
  /** Activation ID */
  id: string | number;
  /** When `true` or `1`, returns raw HTML string instead of JSON */
  preview?: boolean | 1;
}

/**
 * JSON response returned by `getmessage` when `preview` is not set.
 */
export interface EmailMessage {
  status: "success";
  value: string | null;
  /** HTML content of the received email */
  message: string;
}

/**
 * Parameters for reordering a previously used short-term email.
 * Provide either `id`, or both `email` and `site`.
 */
export type ReorderEmailParams =
  | {
      /** Previous activation ID */
      id: string | number;
      email?: never;
      site?: never;
    }
  | {
      id?: never;
      /** Previously ordered email address */
      email: string;
      /** Target site domain */
      site: string;
    };

/**
 * Activation rate entry for a `(site, domain)` pair.
 */
export interface RatioItem {
  site: string;
  domain: string;
  success: number;
  cancels: number;
  all: number;
  ratio: number;
  cancel_percent: number;
}

/**
 * IMAP connection credentials returned with long-term email orders and lookups.
 */
export interface ImapCredentials {
  password: string;
  link: string;
  port: string | number;
}

/**
 * Domain availability and price for long-term emails.
 */
export interface LongliveDomainQuantity {
  count: number;
  price: number;
}

/**
 * Parameters for ordering one or more long-term emails (up to 1000).
 */
export interface OrderLongliveEmailParams {
  /** Target site domain, e.g. `"instagram.com"` */
  site: string;
  /** Mailbox domain to purchase, e.g. `"hotmail.com"` */
  domain: string;
  /** Number of mailboxes to purchase (1 to 1000) */
  count?: number;
}

/**
 * Single purchased long-term email entry.
 */
export interface LongliveEmailItem {
  id: number;
  email: string;
  imap: ImapCredentials;
}

/**
 * Response from ordering long-term emails.
 */
export interface LongliveOrderResponse {
  status: "success";
  count: number;
  emails: LongliveEmailItem[];
  total_price: number;
}

/**
 * Parameters for fetching long-term email order history.
 */
export interface LongliveHistoryParams {
  offset?: number;
  limit?: number;
}

/**
 * Single entry in the long-term email history response.
 */
export interface LongliveHistoryItem {
  alive: boolean;
  messages: unknown;
  id: number;
  from: string;
  imap: ImapCredentials;
  price: number;
  email: string;
  received_at: number;
}

/**
 * Parameters for fetching recent (last 40 minutes) messages for a long-term email.
 */
export interface GetLongliveLastMessagesParams {
  /** Activation ID */
  id: string | number;
  /** Optional subject filter */
  subject?: string;
}

/**
 * Message item returned by `/longlive-email/getlastmessages`.
 */
export interface LongliveLastMessage {
  subject: string;
  from: string;
  message: string;
  created_at: string | number;
}

/**
 * Parameters for fetching all messages for a long-term email.
 */
export interface GetLongliveMessagesParams {
  /** Activation ID */
  id: string | number;
  /** Optional starting Unix timestamp */
  createdAt?: number;
  /** Optional subject filter */
  subject?: string;
}

/**
 * Item returned by `/longlive-email/getmessages` and `/longlive-email/findemail`.
 */
export interface LongliveMessageItem {
  id: string | number;
  email: string;
  from: string;
  imap: ImapCredentials;
  created_at: string | number;
}
