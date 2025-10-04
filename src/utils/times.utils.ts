// utils/times.utils.ts (SIMPLIFIED VERSION)
import moment from "moment-timezone";

export const EST_TIMEZONE = "America/New_York";
export const DEFAULT_TIMEZONE = "America/Toronto";

/**
 * Simplified timezone utility functions
 */
export class TimezoneUtils {
  /**
   * Validate if a date is valid
   */
  static isValidDate(date: Date): boolean {
    return date instanceof Date && !isNaN(date.getTime());
  }

  /**
   * Validate if a timezone string is valid
   */
  static isValidTimezone(timezone: string): boolean {
    try {
      return !!moment.tz.zone(timezone);
    } catch {
      return false;
    }
  }

  /**
   * Check if it's currently the target hour in user's timezone
   * @param timezone User's timezone
   * @param targetHour Hour to check (0-23)
   * @returns boolean indicating if it's currently the target hour
   */
  static isTargetHourInTimezone(
    timezone: string,
    targetHour: number,
    minuteWindow: number = 0
  ): boolean {
    try {
      const currentTime = moment().tz(timezone);
      const currentHour = currentTime.hour();
      const currentMinute = currentTime.minute();

      if (currentHour === targetHour) {
        return minuteWindow === 0 || currentMinute <= minuteWindow;
      }
      return false;
    } catch (error) {
      console.error("Error checking target hour in timezone:", error);
      return false;
    }
  }

  /**
   * Get current time in specified timezone
   */
  static getCurrentTimeInTimezone(timezone: string): Date {
    try {
      return moment().tz(timezone).toDate();
    } catch (error) {
      console.error("Error getting current time in timezone:", error);
      return new Date();
    }
  }

  /**
   * Format date for user display in their timezone
   */
  static formatDateForDisplay(
    utcDate: Date,
    timezone: string = EST_TIMEZONE
  ): string {
    try {
      return moment(utcDate).tz(timezone).format("dddd, MMMM Do");
    } catch (error) {
      console.error("Error formatting date for display:", error);
      return moment(utcDate).format("dddd, MMMM Do");
    }
  }

  /**
   * Format time for user display in their timezone
   */
  static formatTimeForDisplay(
    utcDate: Date,
    timezone: string = EST_TIMEZONE
  ): string {
    try {
      const timeStr = moment(utcDate).tz(timezone).format("h:mm A");
      const timezoneAbbr = moment.tz(timezone).format("z");
      return `${timeStr} ${timezoneAbbr}`;
    } catch (error) {
      console.error("Error formatting time for display:", error);
      return moment(utcDate).format("h:mm A");
    }
  }

  /**
   * Check if a date is today in specified timezone
   */
  static isTodayInTimezone(date: Date, timezone: string): boolean {
    try {
      const dateInTz = moment(date).tz(timezone).format("YYYY-MM-DD");
      const todayInTz = moment().tz(timezone).format("YYYY-MM-DD");
      return dateInTz === todayInTz;
    } catch (error) {
      console.error("Error checking if date is today in timezone:", error);
      return false;
    }
  }

  // Keep legacy methods for backward compatibility
  static estToUtc(dateStr: string, timeStr: string): Date {
    const dateTimeStr = `${dateStr} ${timeStr}`;
    return moment
      .tz(dateTimeStr, "YYYY-MM-DD HH:mm", EST_TIMEZONE)
      .utc()
      .toDate();
  }

  static utcToEst(utcDate: Date): Date {
    return moment(utcDate).tz(EST_TIMEZONE).toDate();
  }

  static formatAsEst(utcDate: Date): string {
    return moment(utcDate).tz(EST_TIMEZONE).format("YYYY-MM-DD HH:mm");
  }
}

// import moment from 'moment-timezone';

// /**
//  * Timezone utility functions for handling Canadian timezones and DST
//  */
// export class TimezoneUtils {
//   /**
//    * Default Canadian timezone (Eastern Time)
//    */
//   static readonly EST_TIMEZONE  = 'America/Toronto';

//   /**
//    * Canadian timezone options
//    */
//   static readonly CANADIAN_TIMEZONES = [
//     'America/Toronto',    // Eastern Time
//     'America/Vancouver',  // Pacific Time
//     'America/Edmonton',   // Mountain Time
//     'America/Winnipeg',   // Central Time
//     'America/Halifax',    // Atlantic Time
//     'America/St_Johns'    // Newfoundland Time
//   ];

//   /**
//    * Converts a date and time string to a Date object in the specified timezone
//    * @param dateStr Date string in YYYY-MM-DD format
//    * @param timeStr Time string in HH:mm format (24-hour)
//    * @param timezone Timezone string (defaults to Toronto/Eastern)
//    * @returns Date object converted to UTC
//    */
//   static convertToUTC(dateStr: string, timeStr: string, timezone = this.EST_TIMEZONE ): Date {
//     const dateTimeStr = `${dateStr} ${timeStr}`;
//     return moment.tz(dateTimeStr, 'YYYY-MM-DD HH:mm', timezone).toDate();
//   }

//   /**
//    * Formats a UTC date to local date in the specified timezone
//    * @param date Date object in UTC
//    * @param timezone Timezone string (defaults to Toronto/Eastern)
//    * @returns Date string in YYYY-MM-DD format in the target timezone
//    */
//   static formatDate(date: Date, timezone = this.EST_TIMEZONE ): string {
//     return moment(date).tz(timezone).format('YYYY-MM-DD');
//   }

//   /**
//    * Formats a UTC time to local time in the specified timezone
//    * @param date Date object in UTC
//    * @param timezone Timezone string (defaults to Toronto/Eastern)
//    * @returns Time string in 12-hour format (hh:mm a) in the target timezone
//    */
//   static formatTime(date: Date, timezone = this.EST_TIMEZONE ): string {
//     return moment(date).tz(timezone).format('hh:mm a');
//   }

//   /**
//    * Checks if the given date is during Daylight Saving Time in the specified timezone
//    * @param date Date to check
//    * @param timezone Timezone string (defaults to Toronto/Eastern)
//    * @returns Boolean indicating if the date is during DST
//    */
//   static isDST(date: Date, timezone = this.EST_TIMEZONE ): boolean {
//     return moment(date).tz(timezone).isDST();
//   }

//   /**
//    * Gets the timezone abbreviation for a given date (e.g., EST/EDT for Toronto)
//    * @param date Date to check
//    * @param timezone Timezone string (defaults to Toronto/Eastern)
//    * @returns Timezone abbreviation string
//    */
//   static getTimezoneAbbr(date: Date, timezone = this.EST_TIMEZONE ): string {
//     return moment(date).tz(timezone).format('z');
//   }

//   /**
//    * Gets the next DST transition date for the specified timezone
//    * @param startDate Optional date to start looking from (defaults to now)
//    * @param timezone Timezone string (defaults to Toronto/Eastern)
//    * @returns Date object of the next DST transition or null if cannot be determined
//    */
//   static getNextDSTTransition(startDate: Date = new Date(), timezone = this.EST_TIMEZONE ): Date | null {
//     try {
//       // Use the provided start date or current date
//       const fromDate = moment(startDate);

//       // Get current year and next year for checking transitions
//       const currentYear = fromDate.year();
//       const nextYear = currentYear + 1;

//       // Canadian DST rules (generally):
//       // - Starts on the second Sunday in March at 2:00 AM (spring forward)
//       // - Ends on the first Sunday in November at 2:00 AM (fall back)

//       // Calculate possible transition dates for current and next year
//       const transitions = [];

//       // Spring transition (March) - current year
//       const marchTransition = moment.tz(`${currentYear}-03-01`, 'YYYY-MM-DD', timezone)
//         .day(0) // First Sunday
//         .add(1, 'week') // Second Sunday
//         .hour(2).minute(0).second(0);

//       // Fall transition (November) - current year
//       const novemberTransition = moment.tz(`${currentYear}-11-01`, 'YYYY-MM-DD', timezone)
//         .day(0) // First Sunday
//         .hour(2).minute(0).second(0);

//       // Spring transition (March) - next year
//       const nextMarchTransition = moment.tz(`${nextYear}-03-01`, 'YYYY-MM-DD', timezone)
//         .day(0) // First Sunday
//         .add(1, 'week') // Second Sunday
//         .hour(2).minute(0).second(0);

//       // Add transitions that are in the future
//       if (marchTransition.isAfter(fromDate)) {
//         transitions.push(marchTransition);
//       }

//       if (novemberTransition.isAfter(fromDate)) {
//         transitions.push(novemberTransition);
//       }

//       if (transitions.length === 0) {
//         // If no transitions found in current year, add the next year's March transition
//         transitions.push(nextMarchTransition);
//       }

//       // Sort transitions by date and return the earliest future one
//       transitions.sort((a, b) => a.valueOf() - b.valueOf());

//       // Verify the transition actually changes DST status
//       for (const transition of transitions) {
//         const beforeDST = moment(transition).subtract(1, 'hour').tz(timezone).isDST();
//         const afterDST = moment(transition).add(1, 'hour').tz(timezone).isDST();

//         if (beforeDST !== afterDST) {
//           return transition.toDate();
//         }
//       }

//       // Fallback: return the first transition even if we couldn't verify DST change
//       if (transitions.length > 0) {
//         console.warn('Returning unverified DST transition date');
//         return transitions[0].toDate();
//       }

//       console.error('Could not find any DST transitions');
//       return null;
//     } catch (error) {
//       console.error('Error calculating next DST transition:', error);
//       return null;
//     }
//   }

//   /**
//    * Formats a date and time for display in the user's timezone
//    * @param date Date object to format
//    * @param timezone Timezone string (defaults to Toronto/Eastern)
//    * @returns Formatted date and time string with timezone indicator
//    */
//   static formatDateTimeForDisplay(date: Date, timezone = this.EST_TIMEZONE ): string {
//     const dateTime = moment(date).tz(timezone);
//     const dateStr = dateTime.format('YYYY-MM-DD');
//     const timeStr = dateTime.format('hh:mm a');
//     const tzAbbr = dateTime.format('z');

//     return `${dateStr} at ${timeStr} ${tzAbbr}`;
//   }
// }
