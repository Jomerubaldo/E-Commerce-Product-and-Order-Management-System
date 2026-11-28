import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { login } from "../services/authService";
import { useAuthStore } from "../store/authStore";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      const response = await login(email, password);
      console.log(response.data);

      const { token, user } = response.data.data;
      console.log("Saved token:", token);

      useAuthStore.getState().setAuth({ token, user });
      // pag tama credential pupunta sa routes admin
      navigate(location.state?.from?.pathname || "/admin", { replace: true });
    } catch (error) {
      console.error(error.response?.data || error.message);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto mt-20 max-w-sm space-y-4 p-6 flex flex-col"
    >
      <input
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        type="email"
        className="border-2"
        placeholder="email"
      />
      <input
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        type="password"
        className="border-2"
        placeholder="password"
      />
      <button
        type="submit"
        className="border-2 px-3 py-1 bg-green-400 text-white"
      >
        Login
      </button>
    </form>
  );
};

export default LoginPage;
