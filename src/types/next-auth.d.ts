import "next-auth";

declare module "next-auth" {
  interface User {
    id?: string;
    email?: string;
    name?: string;
    role?: string;
    apartmentId?: string;
    apartmentName?: string;
  }

  interface Session {
    user: {
      id?: string;
      email?: string;
      name?: string;
      role?: string;
      apartmentId?: string;
      apartmentName?: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    email?: string;
    name?: string;
    role?: string;
    apartmentId?: string;
    apartmentName?: string;
  }
}
