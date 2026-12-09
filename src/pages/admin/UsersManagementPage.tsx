import { useEffect, useMemo, useState, type FormEvent } from 'react';

interface User {
  id_usuario: number;
  nombre: string;
  apellido: string;
  correo: string;
  rol: 'USUARIO' | 'ADMINISTRADOR';
  roles?: ('USUARIO' | 'ADMINISTRADOR')[];
  activo: boolean;
  fecha_registro: string;
  ultimo_acceso: string | null;
  debe_cambiar_password: boolean;
}

interface AdminFormData {
  nombre: string;
  apellido: string;
  correo: string;
}

type UserCategory = 'ADMINISTRADOR' | 'USUARIO';
type UserEditFormData = Pick<User, 'nombre' | 'apellido' | 'correo' | 'rol' | 'activo'> & {
  roles: ('USUARIO' | 'ADMINISTRADOR')[];
};

const emptyAdminForm: AdminFormData = {
  nombre: '',
  apellido: '',
  correo: '',
};

export default function UsersManagementPage(): JSX.Element {
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<UserCategory>('ADMINISTRADOR');
  const [adminForm, setAdminForm] = useState<AdminFormData>(emptyAdminForm);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userEditForm, setUserEditForm] = useState<UserEditFormData>({
    nombre: '',
    apellido: '',
    correo: '',
    rol: 'USUARIO',
    roles: ['USUARIO'],
    activo: true,
  });

  useEffect(() => {
    const fetchUsers = async (): Promise<void> => {
      const token = localStorage.getItem('clb_token');
      try {
        const response = await fetch('/api/admin/users', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = await response.json() as { message?: string; data?: User[] };

        if (!response.ok) {
          throw new Error(body.message || 'Error al cargar usuarios');
        }
        if (!Array.isArray(body.data)) {
          throw new Error('El servidor devolvió una lista de usuarios inválida');
        }

        setUsers(body.data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error desconocido');
      } finally {
        setIsLoading(false);
      }
    };

    void fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const normalizedSearch = searchTerm.toLowerCase();
    return users.filter((user) =>
      (user.roles?.includes(category) || user.rol === category) &&
      [user.nombre, user.apellido, user.correo]
        .some((value) => value.toLowerCase().includes(normalizedSearch))
    );
  }, [category, searchTerm, users]);

  const handleCreateAdmin = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError('');
    setSuccess('');

    setIsCreating(true);
    try {
      const token = localStorage.getItem('clb_token');
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nombre: adminForm.nombre,
          apellido: adminForm.apellido,
          correo: adminForm.correo,
        }),
      });
      const body = await response.json() as { message?: string; data?: User };

      if (!response.ok || !body.data) {
        throw new Error(body.message || 'No se pudo crear la cuenta administrativa');
      }

      const createdUser = body.data;
      setUsers((currentUsers) => [
        createdUser,
        ...currentUsers.filter((user) => user.id_usuario !== createdUser.id_usuario),
      ]);
      setAdminForm(emptyAdminForm);
      setCategory('ADMINISTRADOR');
      setSuccess('Cuenta creada. Se envió una contraseña temporal al correo indicado; deberá cambiarla al iniciar sesión.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeactivate = async (userId: number): Promise<void> => {
    if (!window.confirm('¿Desactivar este usuario?')) return;

    setError('');
    setSuccess('');
    const token = localStorage.getItem('clb_token');
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(body.message || 'Error al desactivar usuario');
      }

      setUsers((currentUsers) =>
        currentUsers.map((user) =>
          user.id_usuario === userId ? { ...user, activo: false } : user
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    }
  };

  const handleReactivate = async (userId: number): Promise<void> => {
    if (!window.confirm('¿Reactivar esta cuenta?')) return;

    setError('');
    setSuccess('');
    setUpdatingUserId(userId);
    try {
      const token = localStorage.getItem('clb_token');
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ activo: true }),
      });
      const body = await response.json() as { message?: string };

      if (!response.ok) {
        throw new Error(body.message || 'Error al reactivar usuario');
      }

      setUsers((currentUsers) =>
        currentUsers.map((user) =>
          user.id_usuario === userId ? { ...user, activo: true } : user
        )
      );
      setSuccess('La cuenta se reactivó correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const startEditingUser = (user: User): void => {
    setEditingUser(user);
    setUserEditForm({
      nombre: user.nombre,
      apellido: user.apellido,
      correo: user.correo,
      rol: user.rol,
      roles: user.roles?.length ? user.roles : [user.rol],
      activo: user.activo,
    });
    setError('');
    setSuccess('');
  };

  const handleUpdateUser = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (!editingUser) return;

    setError('');
    setSuccess('');
    setUpdatingUserId(editingUser.id_usuario);
    try {
      const token = localStorage.getItem('clb_token');
      const response = await fetch(`/api/admin/users/${editingUser.id_usuario}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(userEditForm),
      });
      const body = await response.json() as { message?: string; data?: User };
      if (!response.ok || !body.data) {
        throw new Error(body.message || 'No se pudo actualizar el usuario.');
      }

      const updatedUser = body.data;
      setUsers((currentUsers) => currentUsers.map((user) =>
        user.id_usuario === updatedUser.id_usuario ? updatedUser : user
      ));
      setEditingUser(null);
      setSuccess('Los datos del usuario se actualizaron correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setUpdatingUserId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#1F4E34]">Gestión de Usuarios</h1>
          <p className="mt-2 text-slate-600">Administra usuarios y cuentas administrativas</p>
        </div>

        <section className="mb-6 rounded-lg border border-slate-200 bg-white p-6 shadow-soft">
          <h2 className="text-xl font-semibold text-slate-900">Crear administrador</h2>
          <p className="mt-1 text-sm text-slate-600">
            La contraseña temporal se enviará por correo y deberá cambiarse en el primer ingreso.
          </p>
          <form onSubmit={handleCreateAdmin} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Nombre
              <input
                required
                maxLength={100}
                value={adminForm.nombre}
                onChange={(event) => setAdminForm({ ...adminForm, nombre: event.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                autoComplete="given-name"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Apellido
              <input
                required
                maxLength={100}
                value={adminForm.apellido}
                onChange={(event) => setAdminForm({ ...adminForm, apellido: event.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                autoComplete="family-name"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 sm:col-span-2">
              Correo electrónico
              <input
                required
                type="email"
                maxLength={255}
                value={adminForm.correo}
                onChange={(event) => setAdminForm({ ...adminForm, correo: event.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                autoComplete="email"
              />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={isCreating}
                className="rounded-lg bg-[#1F4E34] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#163c2b] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCreating ? 'Creando cuenta...' : 'Crear administrador'}
              </button>
            </div>
          </form>
        </section>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="mb-4 rounded-lg border border-green-300 bg-green-50 px-4 py-3 text-sm text-green-700">
            {success}
          </div>
        )}

        <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Categoría de cuentas">
          {([
            ['ADMINISTRADOR', 'Administradores'],
            ['USUARIO', 'Usuarios generales'],
          ] as const).map(([role, label]) => (
            <button
              key={role}
              type="button"
              role="tab"
              aria-selected={category === role}
              onClick={() => setCategory(role)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                category === role
                  ? 'bg-[#1F4E34] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {label} ({users.filter((user) => user.rol === role).length})
            </button>
          ))}
        </div>

        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
          <input
            type="search"
            aria-label="Buscar cuentas"
            placeholder="Buscar por nombre, apellido o correo..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm placeholder-slate-500 focus:border-[#1F4E34] focus:outline-none"
          />
        </div>

        <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-soft md:block">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-600">Cargando usuarios...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-slate-600">
              No se encontraron {category === 'ADMINISTRADOR' ? 'administradores' : 'usuarios'}.
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8F9FA]">
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Nombre</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Correo</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Rol</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Estado</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Último Acceso</th>
                  <th className="px-6 py-3 text-center text-sm font-semibold text-slate-700">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id_usuario} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-6 py-4 text-sm text-slate-900">{user.nombre} {user.apellido}</td>
                    <td className="px-6 py-4 text-sm text-slate-900">{user.correo}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                        user.rol === 'ADMINISTRADOR' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {(user.roles?.length ? user.roles : [user.rol]).map((role) =>
                          role === 'ADMINISTRADOR' ? 'Administrador' : 'Usuario'
                        ).join(' + ')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                        user.activo ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {user.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {user.ultimo_acceso ? new Date(user.ultimo_acceso).toLocaleDateString('es-BO') : 'Nunca'}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <button type="button" onClick={() => startEditingUser(user)} className="text-xs font-semibold text-[#1F4E34] hover:underline">
                          Editar
                        </button>
                        {user.activo ? (
                          <button
                            type="button"
                            onClick={() => void handleDeactivate(user.id_usuario)}
                            className="text-xs font-medium text-red-600 transition hover:text-red-800"
                          >
                            Desactivar
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingUserId === user.id_usuario}
                            onClick={() => void handleReactivate(user.id_usuario)}
                            className="text-xs font-medium text-green-700 transition hover:text-green-900 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {updatingUserId === user.id_usuario ? 'Guardando...' : 'Reactivar'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="grid gap-3 md:hidden">
          {isLoading ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">Cargando usuarios...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No se encontraron {category === 'ADMINISTRADOR' ? 'administradores' : 'usuarios'}.
            </div>
          ) : filteredUsers.map((user) => (
            <article key={user.id_usuario} className="min-w-0 rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="break-words font-semibold text-slate-900">{user.nombre} {user.apellido}</h2>
                  <p className="mt-1 break-all text-sm text-slate-600">{user.correo}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                  user.activo ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}>
                  {user.activo ? 'Activo' : 'Inactivo'}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                  user.rol === 'ADMINISTRADOR' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                }`}>
                  {user.rol === 'ADMINISTRADOR' ? 'Administrador' : 'Usuario'}
                </span>
                <span className="text-xs text-slate-500">
                  Último acceso: {user.ultimo_acceso ? new Date(user.ultimo_acceso).toLocaleDateString('es-BO') : 'Nunca'}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => startEditingUser(user)} className="text-sm font-semibold text-[#1F4E34] hover:underline">
                  Editar
                </button>
                {user.activo ? (
                  <button type="button" onClick={() => void handleDeactivate(user.id_usuario)} className="text-sm font-medium text-red-600 hover:underline">
                    Desactivar
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={updatingUserId === user.id_usuario}
                    onClick={() => void handleReactivate(user.id_usuario)}
                    className="text-sm font-medium text-green-700 hover:underline disabled:opacity-60"
                  >
                    {updatingUserId === user.id_usuario ? 'Guardando...' : 'Reactivar'}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
            <p className="text-sm text-slate-600">Total en esta categoría</p>
            <p className="mt-2 text-3xl font-bold text-[#1F4E34]">{filteredUsers.length}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-soft">
            <p className="text-sm text-slate-600">Cuentas activas en esta categoría</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {filteredUsers.filter((user) => user.activo).length}
            </p>
          </div>
        </div>

        {editingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4" role="presentation">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-user-title"
              className="my-auto w-full max-w-xl rounded-xl bg-white p-5 shadow-xl sm:p-6"
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h2 id="edit-user-title" className="text-xl font-bold text-[#1F4E34]">Editar usuario</h2>
                  <p className="mt-1 text-sm text-slate-600">Actualiza los datos, el rol o el estado de la cuenta.</p>
                </div>
                <button type="button" onClick={() => setEditingUser(null)} className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100" aria-label="Cerrar">
                  ✕
                </button>
              </div>
              {error && (
                <div role="alert" className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}
              <form onSubmit={handleUpdateUser} className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Nombre
                  <input
                    required
                    maxLength={100}
                    value={userEditForm.nombre}
                    onChange={(event) => setUserEditForm({ ...userEditForm, nombre: event.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    autoComplete="given-name"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Apellido
                  <input
                    required
                    maxLength={100}
                    value={userEditForm.apellido}
                    onChange={(event) => setUserEditForm({ ...userEditForm, apellido: event.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    autoComplete="family-name"
                  />
                </label>
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Correo electrónico
                  <input
                    required
                    type="email"
                    maxLength={255}
                    value={userEditForm.correo}
                    onChange={(event) => setUserEditForm({ ...userEditForm, correo: event.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    autoComplete="email"
                  />
                </label>
                <fieldset className="text-sm font-medium text-slate-700">
                  <legend>Roles asignados</legend>
                  <div className="mt-2 flex flex-wrap gap-4">
                    {(['USUARIO', 'ADMINISTRADOR'] as const).map((role) => (
                      <label key={role} className="flex items-center gap-2 font-normal">
                        <input
                          type="checkbox"
                          checked={userEditForm.roles.includes(role)}
                          disabled={userEditForm.roles.length === 1 && userEditForm.roles.includes(role)}
                          onChange={(event) => {
                            const roles = event.target.checked
                              ? [...userEditForm.roles, role]
                              : userEditForm.roles.filter((item) => item !== role);
                            setUserEditForm({ ...userEditForm, roles, rol: roles[0] || 'USUARIO' });
                          }}
                          className="h-4 w-4 accent-[#1F4E34] disabled:cursor-not-allowed"
                        />
                        {role === 'ADMINISTRADOR' ? 'Administrador' : 'Usuario'}
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-xs font-normal text-slate-500">Debes mantener al menos un rol asignado.</p>
                </fieldset>
                <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={userEditForm.activo}
                    onChange={(event) => setUserEditForm({ ...userEditForm, activo: event.target.checked })}
                    className="h-4 w-4 accent-[#1F4E34]"
                  />
                  Cuenta activa
                </label>
                <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 sm:col-span-2">
                  <button type="button" onClick={() => setEditingUser(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={updatingUserId === editingUser.id_usuario}
                    className="rounded-lg bg-[#1F4E34] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163c2b] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {updatingUserId === editingUser.id_usuario ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
