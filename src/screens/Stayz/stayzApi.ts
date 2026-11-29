import {
  SupportTicket,
  Booking,
  BookingInput,
  BookingResult,
  ChatMessage,
  Listing,
  Notice,
  PaymentMethod,
  Quote,
  Review,
  SearchQuery,
  Thread,
} from './stayzTypes';

export interface StayzApi {
  listSupport(): Promise<SupportTicket[]>;
  submitSupport(body:string,clientKey:string,bookingId?:string,kind?:'question'|'dispute'): Promise<string>;
  loadContent(): Promise<Record<string,string>>;
  searchListings(q: SearchQuery): Promise<Listing[]>;
  getListing(id: string): Promise<Listing>;
  getUnavailableDates(listingId: string, mode?: string): Promise<string[]>;
  getBusyHours(listingId: string, date: string): Promise<string[]>;
  getReviews(listingId: string): Promise<Review[]>;
  listBookings(): Promise<Booking[]>;
  getBooking(id: string): Promise<Booking>;
  prepareQuote(input: BookingInput): Promise<Quote>;
  createBooking(input: BookingInput): Promise<BookingResult>;
  cancelBooking(id: string): Promise<Booking>;
  prepareChangeQuote(id: string, start: string, end: string): Promise<Quote>;
  prepareExtensionQuote(id: string, units: number): Promise<Quote>;
  requestChange(id: string, start: string, end: string, diff: number, quoteId?: string): Promise<Booking>;
  requestExtension(id: string, units: number, price: number, methodId: string, quoteId?: string): Promise<Booking>;
  uploadReviewPhoto(bookingId: string, base64: string): Promise<string>;
  submitReview(bookingId: string, rating: number, text: string, photos?: string[]): Promise<void>;
  listSaved(): Promise<string[]>;
  toggleSaved(listingId: string): Promise<string[]>;
  getListings(ids: string[]): Promise<Listing[]>;
  walletBalance(): Promise<number>;
  listPaymentMethods(): Promise<PaymentMethod[]>;
  listThreads(): Promise<Thread[]>;
  startThread(listingId: string, title: string): Promise<string>;
  listMessages(threadId: string): Promise<ChatMessage[]>;
  sendMessage(threadId: string, body: string, clientKey?: string): Promise<ChatMessage>;
  listNotices(): Promise<Notice[]>;
  markNoticesRead(): Promise<void>;
}
