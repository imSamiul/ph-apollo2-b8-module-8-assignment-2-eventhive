export const USER_ROLES = ['attendee', 'organizer'] as const;
export type TUserRole = (typeof USER_ROLES)[number]; // 'attendee' | 'organizer'

export type TCreateUserInput = {
  name: string;
  email: string;
  password: string;
  role?: TUserRole;
};

export type TUserResponse = {
  id: number;
  name: string;
  email: string;
  role: TUserRole;
  created_at: Date;
  updated_at: Date;
};

export type TLoginUserResponse = Omit<
  TUserResponse,
  'created_at' | 'updated_at'
>;

export type TUserRecord = TUserResponse & {
  password: string;
};
