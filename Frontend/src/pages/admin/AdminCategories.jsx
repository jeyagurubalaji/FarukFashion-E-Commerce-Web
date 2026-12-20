import { useEffect, useState } from 'react';
import { adminAPI } from '../../services/api';
import { toast } from 'react-toastify';
import { FiPlus, FiEdit2, FiTrash2 } from 'react-icons/fi';

const emptyForm = {
  name: '',
  slug: '',
  emoji: '🛍️',
  displayOrder: 0,
  active: true,
};

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    adminAPI.categories()
      .then((res) => setCategories(res.data || []))
      .catch(() => toast.error('Failed to load categories'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm, displayOrder: categories.length + 1 });
    setShowModal(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name || '',
      slug: c.slug || '',
      emoji: c.emoji || '🛍️',
      displayOrder: c.displayOrder ?? 0,
      active: c.active !== false,
    });
    setShowModal(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || form.name.trim(),
      emoji: form.emoji.trim() || '🛍️',
      displayOrder: Number(form.displayOrder) || 0,
      active: form.active,
    };

    try {
      if (editing) {
        await adminAPI.updateCategory(editing.id || editing._id, payload);
        toast.success('Category updated');
      } else {
        await adminAPI.createCategory(payload);
        toast.success('Category created');
      }
      setShowModal(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c) => {
    const id = c.id || c._id;
    if (!id) return toast.error('Missing category id');
    if (!confirm(`Delete category "${c.name}"?`)) return;
    try {
      await adminAPI.deleteCategory(id);
      toast.success('Category deleted');
      setCategories((prev) => prev.filter((x) => (x.id || x._id) !== id));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div>
      <div className="admin-toolbar">
        <div>
          <h1 className="admin-page-title">Categories</h1>
          <p className="admin-page-sub" style={{ marginBottom: 0 }}>
            Create & manage storefront categories
          </p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>
          <FiPlus /> Add Category
        </button>
      </div>

      {loading ? (
        <div className="loader" />
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Emoji</th>
                <th>Name</th>
                <th>Slug</th>
                <th>Order</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center' }}>No categories found.</td></tr>
              ) : (
                categories.map((c) => (
                  <tr key={c.id || c._id}>
                    <td style={{ fontSize: 20 }}>{c.emoji || '🛍️'}</td>
                    <td><strong style={{ color: 'var(--cream)' }}>{c.name}</strong></td>
                    <td><code>{c.slug}</code></td>
                    <td>{c.displayOrder ?? 0}</td>
                    <td>
                      <span className={`badge ${c.active !== false ? '' : 'badge-outline'}`}>
                        {c.active !== false ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button type="button" className="btn btn-ghost" style={{ padding: 6 }} onClick={() => openEdit(c)} title="Edit">
                        <FiEdit2 size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: 6, color: 'var(--danger)' }}
                        onClick={() => handleDelete(c)}
                        title="Delete"
                      >
                        <FiTrash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
          <div className="admin-modal">
            <h2>{editing ? 'Edit Category' : 'Add Category'}</h2>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Category Name *</label>
                <input
                  className="form-control"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Backpacks"
                  required
                />
              </div>
              <div className="form-group">
                <label>Slug (optional, auto-generated from name)</label>
                <input
                  className="form-control"
                  name="slug"
                  value={form.slug}
                  onChange={handleChange}
                  placeholder="e.g. BACKPACKS"
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Emoji</label>
                  <input
                    className="form-control"
                    name="emoji"
                    value={form.emoji}
                    onChange={handleChange}
                    placeholder="🛍️"
                  />
                </div>
                <div className="form-group">
                  <label>Display Order</label>
                  <input
                    type="number"
                    className="form-control"
                    name="displayOrder"
                    value={form.displayOrder}
                    onChange={handleChange}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.25rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" name="active" checked={form.active} onChange={handleChange} /> Active (show on Home & Navbar)
                </label>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}