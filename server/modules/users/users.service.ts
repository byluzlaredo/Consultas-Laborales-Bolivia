import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { queryDb, queryDbSingle, execDb, getClient } from '../../database/index.js';
import { getPasswordRequirementsMessage } from '../auth/passwordValidation.js';
import { emailService } from '../email/email.service.js';
import type {
  UpdateProfileDto,
  ChangePasswordDto,
  AdminUpdateUserDto,
  CreateAdminUserDto,
} from './users.dto.js';

interface UsuarioDb {
  id_usuario: number;
  nombre: string;
  apellido: string;
  departamento: import('../auth/auth.dto.js').DepartamentoBolivia | null;
  correo: string;
  password_hash: string;
  rol: 'USUARIO' | 'ADMINISTRADOR';
  roles?: ('USUARIO' | 'ADMINISTRADOR')[];
  activo: boolean;
  fecha_registro: string;
  ultimo_acceso: string | null;
  debe_cambiar_password?: boolean;
}

export interface UserResponse {
  id_usuario: number;
  nombre: string;
  apellido: string;
  departamento: import('../auth/auth.dto.js').DepartamentoBolivia | null;
  correo: string;
  rol: 'USUARIO' | 'ADMINISTRADOR';
  roles: ('USUARIO' | 'ADMINISTRADOR')[];
  activo: boolean;
  fecha_registro: string;
  ultimo_acceso: string | null;
  debe_cambiar_password: boolean;
}

export class UsersService {
  static generateTemporaryPassword(): string {
    return `${randomBytes(24).toString('base64url')}A7!`;
  }

  static validateAdminUserInput(data: CreateAdminUserDto): { valid: boolean; error?: string } {
    if (
      typeof data?.nombre !== 'string' ||
      typeof data.apellido !== 'string' ||
      typeof data.correo !== 'string' ||
      !data.nombre.trim() ||
      !data.apellido.trim() ||
      !data.correo.trim()
    ) {
      return { valid: false, error: 'Por favor, complete todos los campos obligatorios.' };
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.correo.trim())) {
      return { valid: false, error: 'El correo electrónico no es válido' };
    }

    return { valid: true };
  }

  static validateAdminUpdateUserInput(data: AdminUpdateUserDto): { valid: boolean; error?: string } {
    if (!data || typeof data !== 'object') {
      return { valid: false, error: 'Los datos del usuario no son válidos.' };
    }

    for (const [field, label] of [['nombre', 'nombre'], ['apellido', 'apellido']] as const) {
      const value = data[field];
      if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.trim().length > 100)) {
        return { valid: false, error: `El ${label} debe tener entre 1 y 100 caracteres.` };
      }
    }

    if (data.correo !== undefined) {
      if (typeof data.correo !== 'string' || data.correo.trim().length > 255 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.correo.trim())) {
        return { valid: false, error: 'El correo electrónico no es válido.' };
      }
    }

    if (data.rol !== undefined && data.rol !== 'USUARIO' && data.rol !== 'ADMINISTRADOR') {
      return { valid: false, error: 'El rol seleccionado no es válido.' };
    }

    if (data.roles !== undefined) {
      if (!Array.isArray(data.roles) || data.roles.length === 0 ||
        data.roles.some((role) => role !== 'USUARIO' && role !== 'ADMINISTRADOR')) {
        return { valid: false, error: 'Debes asignar al menos un rol válido.' };
      }
    }

    if (data.activo !== undefined && typeof data.activo !== 'boolean') {
      return { valid: false, error: 'El estado de la cuenta no es válido.' };
    }

    return { valid: true };
  }

  /**
   * Crear una cuenta administrativa. El rol se fija en el servidor.
   */
  static async createAdminUser(data: CreateAdminUserDto): Promise<UserResponse> {
    const validation = this.validateAdminUserInput(data);
    if (!validation.valid) throw new Error(validation.error);

    const nombre = data.nombre.trim().replace(/[ \t]{2,}/g, ' ');
    const apellido = data.apellido.trim().replace(/[ \t]{2,}/g, ' ');
    const correo = data.correo.trim().toLowerCase();
    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 10);
    const client = await getClient();

    try {
      await client.query('BEGIN');
      const existing = await client.query(
        'SELECT id_usuario FROM usuario WHERE LOWER(correo) = LOWER($1) FOR UPDATE',
        [correo]
      );
      if (existing.rowCount) throw new Error('El correo electrónico ya se encuentra registrado');

      const result = await client.query<UsuarioDb>(
        `INSERT INTO usuario
           (nombre, apellido, correo, password_hash, departamento, rol, roles, activo, fecha_registro, debe_cambiar_password)
         VALUES ($1, $2, $3, $4, NULL, 'ADMINISTRADOR', ARRAY['ADMINISTRADOR']::TEXT[], TRUE, CURRENT_TIMESTAMP, TRUE)
         RETURNING *`,
        [nombre, apellido, correo, passwordHash]
      );
      const user = result.rows[0];
      if (!user) throw new Error('No se pudo crear la cuenta administrativa');

      try {
        await emailService.sendTemporaryPasswordEmail(correo, nombre, temporaryPassword);
      } catch (emailError) {
        console.error('No se pudo enviar la contraseña temporal de la cuenta administrativa.', emailError);
        throw new Error('No se pudo enviar el correo con la contraseña temporal. La cuenta no fue creada; verifica la configuración de correo e inténtalo nuevamente.');
      }

      await client.query('COMMIT');
      return this.toUserResponse(user);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Obtener perfil del usuario autenticado
   */
  static async getProfile(userId: number): Promise<UserResponse> {
    const user = await queryDbSingle<UsuarioDb>(
      'SELECT * FROM usuario WHERE id_usuario = $1',
      [userId]
    );

    if (!user) throw new Error('Usuario no encontrado');

    return this.toUserResponse(user);
  }

  /**
   * Actualizar perfil del usuario
   */
  static async updateProfile(userId: number, data: UpdateProfileDto): Promise<UserResponse> {
    if (data.nombre !== undefined && !data.nombre.trim()) {
      throw new Error('El nombre no puede estar vacío');
    }
    if (data.apellido !== undefined && !data.apellido.trim()) {
      throw new Error('El apellido no puede estar vacío');
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.nombre !== undefined) {
      updates.push(`nombre = $${paramIndex++}`);
      values.push(data.nombre.trim().replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/g, ''));
    }

    if (data.apellido !== undefined) {
      updates.push(`apellido = $${paramIndex++}`);
      values.push(data.apellido.trim().replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/g, ''));
    }

    if (updates.length === 0) {
      return this.getProfile(userId);
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(userId);

    const user = await queryDbSingle<UsuarioDb>(
      `UPDATE usuario SET ${updates.join(', ')} WHERE id_usuario = $${paramIndex} RETURNING *`,
      values
    );

    if (!user) throw new Error('No se pudo actualizar el perfil');

    return this.toUserResponse(user);
  }

  /**
   * Cambiar contraseña del usuario
   */
  static async changePassword(userId: number, data: ChangePasswordDto): Promise<void> {
    if (data.passwordNueva !== data.passwordConfirm) {
      throw new Error('Las nuevas contraseñas no coinciden');
    }

    const newPassword = data.passwordNueva || '';
    const passwordError = getPasswordRequirementsMessage(newPassword);
    if (passwordError) throw new Error(passwordError);

    const user = await queryDbSingle<UsuarioDb>(
      'SELECT * FROM usuario WHERE id_usuario = $1',
      [userId]
    );

    if (!user) throw new Error('Usuario no encontrado');

    const isValid = await bcrypt.compare(data.passwordActual, user.password_hash);
    if (!isValid) {
      throw new Error('La contraseña actual es incorrecta');
    }
    if (await bcrypt.compare(data.passwordNueva, user.password_hash)) {
      throw new Error('La nueva contraseña debe ser diferente a la contraseña actual');
    }

    const newPasswordHash = await bcrypt.hash(data.passwordNueva, 10);
    await execDb(
      'UPDATE usuario SET password_hash = $1, debe_cambiar_password = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id_usuario = $2',
      [newPasswordHash, userId]
    );
  }

  /**
   * Obtener todos los usuarios (solo admin)
   */
  static async getAllUsers(): Promise<UserResponse[]> {
    const users = await queryDb<UsuarioDb>(
      'SELECT * FROM usuario ORDER BY fecha_registro DESC',
      []
    );

    return users.map((user) => this.toUserResponse(user));
  }

  /**
   * Obtener usuario por ID (solo admin)
   */
  static async getUserById(userId: number): Promise<UserResponse> {
    const user = await queryDbSingle<UsuarioDb>(
      'SELECT * FROM usuario WHERE id_usuario = $1',
      [userId]
    );

    if (!user) throw new Error('Usuario no encontrado');

    return this.toUserResponse(user);
  }

  /**
   * Actualizar usuario (solo admin)
   */
  static async updateUser(userId: number, data: AdminUpdateUserDto): Promise<UserResponse> {
    const validation = this.validateAdminUpdateUserInput(data);
    if (!validation.valid) throw new Error(validation.error);

    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.nombre !== undefined) {
      updates.push(`nombre = $${paramIndex++}`);
      values.push(data.nombre.trim().replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/g, ''));
    }

    if (data.apellido !== undefined) {
      updates.push(`apellido = $${paramIndex++}`);
      values.push(data.apellido.trim().replace(/[ \t]{2,}/g, ' ').replace(/^[ \t]+|[ \t]+$/g, ''));
    }

    if (data.correo !== undefined) {
      const correo = data.correo.trim().toLowerCase();
      const existing = await queryDbSingle<{ id_usuario: number }>(
        'SELECT id_usuario FROM usuario WHERE LOWER(correo) = LOWER($1) AND id_usuario <> $2',
        [correo, userId]
      );
      if (existing) throw new Error('El correo electrónico ya se encuentra registrado');

      updates.push(`correo = $${paramIndex++}`);
      values.push(correo);
    }

    if (data.rol !== undefined && data.roles === undefined) {
      updates.push(`rol = $${paramIndex++}`);
      values.push(data.rol);
      updates.push(`roles = $${paramIndex++}`);
      values.push([data.rol]);
    }

    if (data.roles !== undefined) {
      const roles = Array.from(new Set(data.roles));
      updates.push(`roles = $${paramIndex++}`);
      values.push(roles);
      updates.push(`rol = $${paramIndex++}`);
      values.push(roles[0]);
    }

    if (data.activo !== undefined) {
      updates.push(`activo = $${paramIndex++}`);
      values.push(data.activo);
    }

    if (updates.length === 0) {
      return this.getUserById(userId);
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(userId);

    const user = await queryDbSingle<UsuarioDb>(
      `UPDATE usuario SET ${updates.join(', ')} WHERE id_usuario = $${paramIndex} RETURNING *`,
      values
    );

    if (!user) throw new Error('No se pudo actualizar el usuario');

    return this.toUserResponse(user);
  }

  /**
   * Desactivar usuario (solo admin)
   */
  static async deactivateUser(userId: number): Promise<void> {
    await execDb(
      'UPDATE usuario SET activo = FALSE, updated_at = CURRENT_TIMESTAMP WHERE id_usuario = $1',
      [userId]
    );
  }

  /**
   * Convertir usuario BD a respuesta
   */
  static toUserResponse(user: UsuarioDb): UserResponse {
    const storedRoles = Array.isArray(user.roles) ? Array.from(new Set(user.roles)) : [];
    const roles = storedRoles.length === 1 && storedRoles[0] !== user.rol
      ? [user.rol]
      : [user.rol, ...storedRoles.filter((role) => role !== user.rol)];
    return {
      id_usuario: user.id_usuario,
      nombre: user.nombre,
      apellido: user.apellido,
      departamento: user.departamento,
      correo: user.correo,
      rol: user.rol,
      roles,
      activo: user.activo,
      fecha_registro: user.fecha_registro,
      ultimo_acceso: user.ultimo_acceso,
      debe_cambiar_password: Boolean(user.debe_cambiar_password),
    };
  }

  /**
   * Obtener estadísticas para admin
   */
  static async getStatistics(): Promise<{
    totalUsuarios: number;
    administradores: number;
    usuariosGenerales: number;
    usuariosActivos: number;
    usuariosInactivos: number;
    administradoresActivos: number;
    administradoresInactivos: number;
    usuariosGeneralesActivos: number;
    usuariosGeneralesInactivos: number;
  }> {
    const stats = await queryDbSingle<{
      total: number | string;
      admins: number | string;
      usuarios_generales: number | string;
      activos: number | string;
      inactivos: number | string;
      administradores_activos: number | string;
      administradores_inactivos: number | string;
      usuarios_generales_activos: number | string;
      usuarios_generales_inactivos: number | string;
    }>(
      `SELECT
        COUNT(*)::INTEGER AS total,
        COUNT(*) FILTER (WHERE UPPER(rol) = 'ADMINISTRADOR')::INTEGER AS admins,
        COUNT(*) FILTER (WHERE UPPER(rol) <> 'ADMINISTRADOR')::INTEGER AS usuarios_generales,
        COUNT(*) FILTER (WHERE activo = TRUE)::INTEGER AS activos,
        COUNT(*) FILTER (WHERE activo = FALSE)::INTEGER AS inactivos,
        COUNT(*) FILTER (WHERE UPPER(rol) = 'ADMINISTRADOR' AND activo = TRUE)::INTEGER AS administradores_activos,
        COUNT(*) FILTER (WHERE UPPER(rol) = 'ADMINISTRADOR' AND activo = FALSE)::INTEGER AS administradores_inactivos,
        COUNT(*) FILTER (WHERE UPPER(rol) <> 'ADMINISTRADOR' AND activo = TRUE)::INTEGER AS usuarios_generales_activos,
        COUNT(*) FILTER (WHERE UPPER(rol) <> 'ADMINISTRADOR' AND activo = FALSE)::INTEGER AS usuarios_generales_inactivos
       FROM usuario`,
      []
    );

    return {
      totalUsuarios: Number(stats?.total ?? 0),
      administradores: Number(stats?.admins ?? 0),
      usuariosGenerales: Number(stats?.usuarios_generales ?? 0),
      usuariosActivos: Number(stats?.activos ?? 0),
      usuariosInactivos: Number(stats?.inactivos ?? 0),
      administradoresActivos: Number(stats?.administradores_activos ?? 0),
      administradoresInactivos: Number(stats?.administradores_inactivos ?? 0),
      usuariosGeneralesActivos: Number(stats?.usuarios_generales_activos ?? 0),
      usuariosGeneralesInactivos: Number(stats?.usuarios_generales_inactivos ?? 0),
    };
  }
}
