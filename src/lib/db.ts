// This file is the "Bridge" between our App and our Database (Supabase).
// We use these functions to save and load data permanently.

import { supabase } from "../config/supabase";
import type { Charger, Booking, Review } from "../app/data/mock-data";
import type { UserVehicle } from "../app/data/ev-data";
import { format, parse } from "date-fns";

/**
 * --- WHAT ARE MAPPERS? ---
 * Our database uses "snake_case" (like owner_id) but React likes "camelCase" (like ownerId).
 * These "Map" functions act as translators between the two worlds.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCharger(row: any): Charger {
  return {
    id: row.id,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    ownerAvatar: row.owner_avatar,
    ownerRating: Number(row.owner_rating),
    title: row.title,
    description: row.description,
    image: row.image_url,
    address: row.address,
    city: row.city,
    lat: Number(row.lat),
    lng: Number(row.lng),
    connectorType: row.connector_type,
    power: Number(row.power),
    pricePerHour: Number(row.price_per_hour),
    pricePerKwh: Number(row.price_per_kwh),
    available: row.available,
    availableHours: row.available_hours,
    rating: Number(row.rating),
    reviewCount: row.review_count,
    amenities: row.amenities ?? [],
    instructions: row.instructions,
    verified: row.verified,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapBooking(row: any): Booking {
  let computedStatus = row.status;

  // Only auto-update logical time statuses (ignore manually cancelled ones)
  if (computedStatus !== "cancelled") {
    const now = new Date();
    // FIX: Use date-fns parse() instead of native new Date(string) which
    // is unreliable across browsers (fails on Safari/Firefox for this format)
    const dateTimeFormat = 'MMM d, yyyy h:mm a';
    const startDateTime = parse(`${row.date} ${row.start_time}`, dateTimeFormat, new Date());
    const endDateTime = parse(`${row.date} ${row.end_time}`, dateTimeFormat, new Date());

    // Guard against invalid dates (parse returns Invalid Date if format doesn't match)
    if (!isNaN(startDateTime.getTime()) && !isNaN(endDateTime.getTime())) {
      if (now > endDateTime) {
        computedStatus = "completed";
      } else if (now >= startDateTime && now <= endDateTime) {
        computedStatus = "active";
      } else {
        computedStatus = "upcoming";
      }
    }
  }

  return {
    id: row.id,
    chargerId: row.charger_id,
    chargerTitle: row.charger_title,
    chargerImage: row.charger_image,
    chargerAddress: row.charger_address,
    hostName: row.host_name,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    duration: row.duration,
    totalCost: Number(row.total_cost),
    status: computedStatus,
    connectorType: row.connector_type,
    power: Number(row.power),
    cashedOut: !!row.cashed_out,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapReview(row: any): Review {
  return {
    id: row.id,
    chargerId: row.charger_id,
    bookingId: row.booking_id,
    userId: row.user_id,
    userName: row.user_name,
    userAvatar: row.user_avatar,
    rating: row.rating,
    comment: row.comment,
    date: row.created_at ? format(new Date(row.created_at), "MMM d, yyyy") : "Recently",
    helpful: row.helpful ?? 0,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapVehicle(row: any): UserVehicle {
  return {
    id: row.id,
    modelId: row.model_id,
    brandName: row.brand_name,
    modelName: row.model_name,
    image: row.image_url,
    logoUrl: row.logo_url,
    registrationNumber: row.registration_number,
  };
}

// ─── CHARGERS (THE STATIONS) ──────────────────────────────────

// This function downloads EVERY charging station we have in the database.
export async function fetchChargers(): Promise<Charger[]> {
  const { data, error } = await supabase
    .from("chargers") // Look in the 'chargers' table
    .select("*")      // Grab every column (*)
    .order("created_at", { ascending: false }); // Show newest first
    
  if (error) { 
    console.error("fetchChargers:", error.message); 
    return []; 
  }
  
  // Send the raw database rows through our "translator" (mapCharger)
  return (data ?? []).map(mapCharger);
}

// This function saves a NEW charger when a user lists their home station.
export async function insertCharger(charger: Omit<Charger, "id">): Promise<Charger | null> {
  const { data, error } = await supabase
    .from("chargers")
    .insert({
      // We manually translate each field so the database understands it
      owner_id: charger.ownerId,
      owner_name: charger.ownerName,
      owner_avatar: charger.ownerAvatar,
      owner_rating: charger.ownerRating,
      title: charger.title,
      description: charger.description,
      image_url: charger.image,
      address: charger.address,
      city: charger.city,
      lat: charger.lat,
      lng: charger.lng,
      connector_type: charger.connectorType,
      power: charger.power,
      price_per_hour: charger.pricePerHour,
      price_per_kwh: charger.pricePerKwh,
      available: charger.available,
      available_hours: charger.availableHours,
      rating: charger.rating,
      review_count: charger.reviewCount,
      amenities: charger.amenities,
      instructions: charger.instructions,
      verified: charger.verified,
    })
    .select() // Ask Supabase to send back the saved record (including its new ID)
    .single(); // We only expect one row back
    
  if (error) { console.error("insertCharger:", error.message); return null; }
  return mapCharger(data);
}

// This function updates an existing charger (e.g. changing availability)
// SECURITY: owner_id filter ensures only the charger owner can modify it
export async function updateCharger(id: string, updates: Partial<Omit<Charger, "id">>, ownerId: string): Promise<Charger | null> {
  const dbUpdates: any = {};
  
  if (updates.available !== undefined) dbUpdates.available = updates.available;
  if (updates.title !== undefined) dbUpdates.title = updates.title;
  if (updates.description !== undefined) dbUpdates.description = updates.description;
  if (updates.pricePerHour !== undefined) dbUpdates.price_per_hour = updates.pricePerHour;
  if (updates.availableHours !== undefined) dbUpdates.available_hours = updates.availableHours;
  // Add other fields as needed for the future

  const { data, error } = await supabase
    .from("chargers")
    .update(dbUpdates)
    .eq("id", id)
    .eq("owner_id", ownerId)
    .select()
    .single();

  if (error) { console.error("updateCharger:", error.message); return null; }
  return mapCharger(data);
}

// This function permanently deletes a charger
// SECURITY: owner_id filter ensures only the charger owner can delete it
export async function deleteCharger(id: string, ownerId: string): Promise<boolean> {
  const { error } = await supabase
    .from("chargers")
    .delete()
    .eq("id", id)
    .eq("owner_id", ownerId);

  if (error) { console.error("deleteCharger:", error.message); return false; }
  return true;
}

// ─── Bookings ─────────────────────────────────────────────────

export async function fetchBookings(userId: string): Promise<Booking[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) { console.error("fetchBookings:", error.message); return []; }
  return (data ?? []).map(mapBooking);
}

export async function fetchChargerBookingsByDate(chargerId: string, date: string): Promise<Booking[]> {
  const { data, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("charger_id", chargerId)
    .eq("date", date)
    .neq("status", "cancelled"); // Ignore cancelled bookings
  if (error) { console.error("fetchChargerBookingsByDate:", error.message); return []; }
  return (data ?? []).map(mapBooking);
}

export async function insertBooking(
  booking: Omit<Booking, "id">,
  userId: string,
  paymentId?: string
): Promise<Booking | null> {
  const bookingData = {
    charger_id: booking.chargerId,
    charger_title: booking.chargerTitle,
    charger_image: booking.chargerImage,
    charger_address: booking.chargerAddress,
    host_name: booking.hostName,
    user_id: userId,
    date: booking.date,
    start_time: booking.startTime,
    end_time: booking.endTime,
    duration: booking.duration,
    total_cost: booking.totalCost,
    status: booking.status,
    connector_type: booking.connectorType,
    power: booking.power,
  };

  // Use atomic upsert if paymentId is provided
  if (paymentId) {
    // maybeSingle(): when the payment_id already exists, ignoreDuplicates skips the
    // insert and returns zero rows. single() would treat that as an error.
    const { data, error } = await supabase
      .from("bookings")
      .upsert({ ...bookingData, payment_id: paymentId }, { onConflict: "payment_id", ignoreDuplicates: true })
      .select()
      .maybeSingle();

    if (error) {
      console.error("insertBooking (upsert):", error.message);
      return null;
    }

    // Conflict caused the insert to be skipped: return the booking already saved for this payment
    if (!data) {
      const { data: existingRow, error: queryError } = await supabase
        .from("bookings")
        .select("*")
        .eq("payment_id", paymentId)
        .maybeSingle();

      if (queryError) {
        console.error("insertBooking (query existing):", queryError.message);
        return null;
      }

      return existingRow ? mapBooking(existingRow) : null;
    }

    return mapBooking(data);
  }

  // Regular insert if no paymentId (e.g. wallet). payment_id is left out entirely so
  // this keeps working even before the payment_id column has been added to the database.
  const { data, error } = await supabase
    .from("bookings")
    .insert(bookingData)
    .select()
    .single();

  if (error) { console.error("insertBooking:", error.message); return null; }
  return mapBooking(data);
}

export async function updateBookingStatus(
  id: string,
  status: Booking["status"]
): Promise<void> {
  const { error } = await supabase
    .from("bookings")
    .update({ status })
    .eq("id", id);
  if (error) console.error("updateBookingStatus:", error.message);
}

export async function updateBookingsCashedOutStatus(
  ids: string[],
  cashedOut: boolean
): Promise<boolean> {
  if (!ids || ids.length === 0) return true;
  const { error } = await supabase
    .from("bookings")
    .update({ cashed_out: cashedOut })
    .in("id", ids);
  if (error) {
    console.error("updateBookingsCashedOutStatus:", error.message);
    return false;
  }
  return true;
}

// Fetch all bookings made on chargers owned by a specific host
export async function fetchHostBookings(hostId: string): Promise<Booking[]> {
  // Use a single joined query for efficiency
  const { data, error } = await supabase
    .from("bookings")
    .select("*, chargers!inner(*)")
    .eq("chargers.owner_id", hostId)
    .order("created_at", { ascending: false });

  if (error) { 
    console.error("fetchHostBookings:", error.message); 
    return []; 
  }
  return (data ?? []).map(mapBooking);
}

// ─── Reviews ──────────────────────────────────────────────────

export async function fetchReviews(): Promise<Review[]> {
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) { console.error("fetchReviews:", error.message); return []; }
  return (data ?? []).map(mapReview);
}

export async function insertReview(
  review: Pick<Review, "chargerId" | "bookingId" | "userId" | "userName" | "userAvatar" | "rating" | "comment">
): Promise<Review | null> {
  const { data, error } = await supabase
    .from("reviews")
    .insert({
      charger_id: review.chargerId,
      booking_id: review.bookingId,
      user_id: review.userId,
      user_name: review.userName,
      user_avatar: review.userAvatar,
      rating: review.rating,
      comment: review.comment,
    })
    .select()
    .single();
  if (error) { console.error("insertReview:", error.message); return null; }
  // Note: Charger rating and review_count are automatically updated by DB triggers.
  return mapReview(data);
}

// ─── PROFILES (USER INFO) ──────────────────────────────────────

// Returns null ONLY when the user has no profile row yet.
// If the request itself fails we throw, so a network problem is never mistaken for a new user.
export async function fetchProfile(id: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`fetchProfile: ${error.message}`);
  return data;
}

type ProfileInput = { id: string; name: string; avatar: string; email: string; phone: string };

// Creates the row for a brand-new user. Never changes a row that already exists.
export async function createProfile(p: ProfileInput) {
  const { error } = await supabase.from("profiles").upsert(
    {
      id: p.id,
      name: p.name,
      avatar_url: p.avatar,
      email: p.email,
      phone: p.phone,
      joined_date: format(new Date(), "MMMM yyyy"), // e.g. "October 2025"
    },
    // ignoreDuplicates: true means if the id already exists, skip (don't update)
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (error) console.error("createProfile:", error.message);
}

// "Upsert" is a mix of Update + Insert.
// If the user already exists, update their info. If they are new, create them!
// FIX: joined_date is only set on INSERT, never overwritten on UPDATE.
// This overwrites saved values, so only call it when the user edits their profile.
// Throws if the changes were not saved, so the app never reports a failed save as a success.
export async function upsertProfile(p: ProfileInput) {
  // Step 1: Try inserting as a new user (with joined_date).
  // If they already exist, this is a no-op thanks to ignoreDuplicates.
  await createProfile(p);

  // Step 2: Always update the non-date fields for existing users
  // .select() returns the updated rows: an update that matches no row is not an error by itself
  const { data, error } = await supabase.from("profiles").update({
    name: p.name,
    avatar_url: p.avatar,
    email: p.email,
    phone: p.phone,
  }).eq("id", p.id).select("id");

  if (error) throw new Error(`upsertProfile: ${error.message}`);
  if (!data?.length) throw new Error("upsertProfile: no profile row was updated");
}

// ─── WALLET ───────────────────────────────────────────────────

export async function fetchWalletBalance(userId: string): Promise<number> {
  const { data, error } = await supabase
    .from("profiles")
    .select("wallet_balance")
    .eq("id", userId)
    .single();
  if (error) {
    console.error("fetchWalletBalance:", error.message);
    return 0;
  }
  return Number(data?.wallet_balance) || 0;
}

export async function updateWalletBalance(userId: string, changeAmount: number, type: 'credit' | 'debit', description: string, referenceId?: string): Promise<boolean> {
  // 1. Record transaction
  // The database trigger 'on_wallet_tx' will automatically update the profile's wallet_balance
  const { error } = await supabase.from("wallet_transactions").insert({
    user_id: userId,
    amount: changeAmount,
    type,
    description,
    reference_id: referenceId
  });

  if (error) {
    console.error("updateWalletBalance error:", error.message);
    return false;
  }

  return true;
}

// ─── USER VEHICLES ──────────────────────────────────────────

export async function fetchUserVehicles(userId: string): Promise<UserVehicle[]> {
  const { data, error } = await supabase
    .from("user_vehicles")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("fetchUserVehicles error:", error.message);
    return [];
  }
  return (data ?? []).map(mapVehicle);
}

export async function upsertUserVehicle(userId: string, vehicle: UserVehicle): Promise<boolean> {
  const { error } = await supabase.from("user_vehicles").upsert({
    id: vehicle.id,
    user_id: userId,
    model_id: vehicle.modelId,
    brand_name: vehicle.brandName,
    model_name: vehicle.modelName,
    image_url: vehicle.image,
    logo_url: vehicle.logoUrl,
    registration_number: vehicle.registrationNumber,
  });

  if (error) {
    console.error("upsertUserVehicle error:", error.message);
    return false;
  }
  return true;
}

export async function deleteUserVehicle(id: string): Promise<boolean> {
  const { error } = await supabase.from("user_vehicles").delete().eq("id", id);
  if (error) {
    console.error("deleteUserVehicle error:", error.message);
    return false;
  }
  return true;
}

// ─── Storage: Charger Images ──────────────────────────────────

export async function uploadChargerImage(file: File, ownerId: string): Promise<string> {
  const ext = file.name.split(".").pop();
  const path = `${ownerId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("charger-images")
    .upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) { console.error("uploadChargerImage:", error.message); return ""; }
  const { data } = supabase.storage.from("charger-images").getPublicUrl(path);
  return data.publicUrl;
}
