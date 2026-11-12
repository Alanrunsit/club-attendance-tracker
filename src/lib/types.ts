// Shape returned by check_in_by_code, check_in_student, and register_student.
export type CheckInStatus = 'checked_in' | 'already_checked_in' | 'unknown_code';

export type CheckInResult = {
  status: CheckInStatus;
  student: { id: string; first_name: string; last_name: string } | null;
};

// Error codes raised by the database functions.
export type CheckInErrorCode =
  | 'not_officer'
  | 'meeting_closed'
  | 'invalid_method'
  | 'student_not_found'
  | 'invalid_link';
