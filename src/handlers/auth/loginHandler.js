import { loginUser } from "@/services/auth/loginUser"
import { DEFAULT_TOKEN_TTL_SECONDS, signMobileToken } from "@/lib/requestAuth"

export async function loginHandler(req) {
  try {
    const body = await req.json()

    const user = await loginUser(body)
    const token = signMobileToken(user)

    return Response.json({
      success: true,
      token,
      expiresIn: DEFAULT_TOKEN_TTL_SECONDS,
      user,
    })
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error.message,
      },
      { status: 401 }
    )
  }
}