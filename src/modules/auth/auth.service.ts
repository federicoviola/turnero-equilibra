export async function getCurrentSession() {
  return {
    user: {
      id: "scaffold-user",
      role: "ADMIN"
    }
  };
}
