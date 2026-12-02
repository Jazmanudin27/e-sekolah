const SekolahModel = require('../models/sekolah.model');
const UserModel = require('../models/user.model');
const { query } = require('../config/database');

/**
 * Normalize kode_member value, discarding empty or literal null/undefined strings.
 */
function cleanKodeMember(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  if (!trimmed || ['null', 'undefined'].includes(trimmed.toLowerCase())) return null;
  return trimmed;
}

/**
 * Resolve tenant kode_member strictly from authenticated user first, then query/body fallback.
 */
async function getKodeMemberFromReq(req) {
  const userKm = cleanKodeMember(req.user?.kode_member);
  if (userKm) return userKm;

  if (req.user) {
    if (
      req.user.type === 'Admin' ||
      ((req.user.id || req.user.username) && !req.user.kode_guru && !req.user.kode_kelas && !req.user.kode_siswa)
    ) {
      try {
        let adminRow = req.user.id ? await UserModel.findById(req.user.id) : null;
        if (!adminRow && req.user.username) {
          adminRow = await UserModel.findByUsernameOrEmail(req.user.username);
        }
        const adminKm = cleanKodeMember(adminRow?.kode_member);
        if (adminKm) return adminKm;
      } catch (e) {}
    }

    if (req.user.type === 'Guru' || req.user.kode_guru) {
      try {
        const rows = await query(
          'SELECT kode_member FROM guru WHERE kode_guru = ? OR username = ? LIMIT 1',
          [req.user.kode_guru || '', req.user.username || '']
        );
        const guruKm = cleanKodeMember(rows?.[0]?.kode_member);
        if (guruKm) return guruKm;
      } catch (e) {}
    }

    if (req.user.type === 'Kelas' || req.user.kode_kelas) {
      try {
        const rows = await query(
          'SELECT kode_member FROM kelas WHERE kode_kelas = ? OR username = ? LIMIT 1',
          [req.user.kode_kelas || '', req.user.username || '']
        );
        const kelasKm = cleanKodeMember(rows?.[0]?.kode_member);
        if (kelasKm) return kelasKm;
      } catch (e) {}
    }

    if (req.user.type === 'Siswa' || req.user.kode_siswa) {
      try {
        const rows = await query(
          'SELECT kode_member FROM siswa WHERE kode_siswa = ? OR username = ? LIMIT 1',
          [req.user.kode_siswa || '', req.user.username || '']
        );
        const siswaKm = cleanKodeMember(rows?.[0]?.kode_member);
        if (siswaKm) return siswaKm;
      } catch (e) {}
    }
  }

  return cleanKodeMember(req.query?.kode_member) || cleanKodeMember(req.body?.kode_member);
}

exports.getSekolah = async (req, res) => {
  try {
    const kode_member = await getKodeMemberFromReq(req);
    const data = await SekolahModel.get(kode_member);
    res.json({
      success: true,
      data
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Gagal mengambil data sekolah/member',
      error: error.message
    });
  }
};

exports.updateSekolah = async (req, res) => {
  try {
    const kode_member = await getKodeMemberFromReq(req);
    const updated = await SekolahModel.update(req.body, kode_member);
    res.json({
      success: true,
      message: 'Data sekolah/member berhasil diperbarui',
      data: updated
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Gagal memperbarui data sekolah/member',
      error: error.message
    });
  }
};

